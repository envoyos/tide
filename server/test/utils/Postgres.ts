// Vitest globalSetup: one migrated pgvector container for the database suite, and `startPostgres` for the
// benchmarks. This file is the Promise boundary.
import { NodeServices } from "@effect/platform-node"
import { PgClient } from "@effect/sql-pg/PgClient"
import { database, verify } from "@envoyos/runtime/Database"
import { ConfigProvider, Effect, Exit, Layer, Schedule, Schema, Scope, Stream } from "effect"
import { ChildProcess } from "effect/process"
import { randomUUID } from "node:crypto"
import type { TestProject } from "vitest/node"

import { migrations } from "../../src/Migrate.ts"
import { history } from "../../src/Migrations.ts"

declare module "vitest" {
  interface ProvidedContext {
    tideConnection: string
    /** The superuser, for a test that injects a fault with a trigger. */
    tideOwnerConnection: string
  }
}

const IMAGE = "pgvector/pgvector:1.0.0-pg19-trixie"
  + "@sha256:982950097fbc56a7e66f3e2a064d767c7421bd58cf879d9ea1e4be403e2bb837"

class DockerError extends Schema.TaggedError<DockerError>()("DockerError", {
  command: Schema.String,
  stderr: Schema.String
}) {}

// Runs `docker` to completion and returns its trimmed output.
const docker = (args: ReadonlyArray<string>, env?: Record<string, string>) =>
  Effect.scoped(Effect.gen(function*() {
    const handle = yield* ChildProcess.make("docker", args, { env, extendEnv: true })
    const [stdout, stderr, code] = yield* Effect.all([
      Stream.mkString(Stream.decodeText(handle.stdout)),
      Stream.mkString(Stream.decodeText(handle.stderr)),
      handle.exitCode
    ], { concurrency: "unbounded" })

    if (code !== 0) return yield* new DockerError({ command: args[0]!, stderr: stderr.trim() })
    return stdout.trim()
  }))

const settings = (url: string) => ConfigProvider.layer(ConfigProvider.fromUnknown({ DATABASE_URL: url }))
const connection = (url: string) => database.pipe(Layer.provide(settings(url)))

/** The two ways in: `app`, the restricted role every test uses, and `superuser`, for server-wide settings. */
interface Urls {
  readonly app: string
  readonly superuser: string
}

// `serverSettings` are extra server `-c name=value` pairs.
const postgres = (serverSettings: ReadonlyArray<string>) => Effect.gen(function*() {
  const name = "tide-test-" + randomUUID()
  const password = randomUUID()
  yield* Effect.acquireRelease(
    docker([
      "run",
      "--rm",
      "-d",
      "--name",
      name,
      "-e",
      "POSTGRES_PASSWORD",
      "-p",
      "127.0.0.1::5432",
      // Test data dies with the container, so PostgreSQL skips durability work and keeps it in memory.
      "--tmpfs",
      "/var/lib/postgresql",
      IMAGE,
      "postgres",
      "-c",
      "fsync=off",
      "-c",
      "synchronous_commit=off",
      "-c",
      "full_page_writes=off",
      ...serverSettings.flatMap((setting) => ["-c", setting])
    ], { POSTGRES_PASSWORD: password }),
    () => Effect.orDie(docker(["rm", "-fv", name]))
  )

  // The image's first start initializes on a socket only, so a TCP answer means the final server is up.
  yield* docker(["exec", name, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]).pipe(
    Effect.retry({ schedule: Schedule.spaced("200 millis"), times: 150 })
  )
  const host = yield* docker(["port", name, "5432/tcp"])
  if (!/^127\.0\.0\.1:\d+$/.test(host)) return yield* Effect.die(new Error("Expected loopback PostgreSQL"))

  // One password for every role: the server listens on loopback for this run only.
  const url = (role: string, databaseName: string) =>
    "postgresql://" + role + ":" + password + "@" + host + "/" + databaseName
  const superuser = (databaseName: string, statements: ReadonlyArray<string>) =>
    Effect.gen(function*() {
      const sql = yield* PgClient
      for (const statement of statements) yield* sql.unsafe(statement)
    }).pipe(Effect.provide(connection(url("postgres", databaseName))))

  // The roles of a deployment, as `scripts/test-image.sh` builds them: `migrator` owns the schema, `app` only
  // reads and writes rows.
  yield* superuser("postgres", [
    "CREATE ROLE migrator LOGIN PASSWORD '" + password + "'",
    "CREATE ROLE app LOGIN PASSWORD '" + password + "'",
    "CREATE DATABASE tide"
  ])
  yield* superuser("tide", [
    "GRANT CREATE ON SCHEMA public TO migrator",
    "ALTER DEFAULT PRIVILEGES FOR ROLE migrator GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app",
    "ALTER DEFAULT PRIVILEGES FOR ROLE migrator GRANT USAGE, SELECT ON SEQUENCES TO app"
  ])
  yield* migrations.pipe(Effect.provide(settings(url("migrator", "tide"))))
  yield* superuser("tide", ["REVOKE INSERT, UPDATE, DELETE ON app_migrations FROM app"])
  yield* verify("tide", yield* history).pipe(Effect.provide(connection(url("app", "tide"))))
  return { app: url("app", "tide"), superuser: url("postgres", "tide") } satisfies Urls
})

const start = (serverSettings: ReadonlyArray<string>) =>
  Effect.gen(function*() {
    const scope = yield* Scope.make()
    const urls = yield* postgres(serverSettings).pipe(
      Scope.provide(scope),
      Effect.onError((cause) => Scope.close(scope, Exit.failCause(cause)))
    )

    return { ...urls, stop: () => Effect.runPromise(Scope.close(scope, Exit.void)) }
  }).pipe(Effect.provide(NodeServices.layer))

/**
 * Starts disposable, migrated PostgreSQL in Docker with extra server `settings` (`-c name=value` pairs), and returns
 * its loopback URLs and how to remove it.
 */
export const startPostgres = (settings: ReadonlyArray<string> = []) => Effect.runPromise(start(settings))

export default async function setup(project: TestProject) {
  const { app, superuser, stop } = await startPostgres()
  project.provide("tideConnection", app)
  project.provide("tideOwnerConnection", superuser)
  return stop
}
