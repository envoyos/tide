import { NodeServices } from "@effect/platform-node"
import { database, migrate, verify } from "@envoyos/runtime/Database"
import { ConfigProvider, Effect, Layer } from "effect"
import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { promisify } from "node:util"
import type { TestProject } from "vitest/node"
import { history } from "../../src/Migrations.ts"

declare module "vitest" {
  interface ProvidedContext {
    tideConnection: string
  }
}

export default async function setup(project: TestProject) {
  const run = promisify(execFile)
  const name = "tide-test-" + randomUUID()
  const password = randomUUID()
  const stop = () => run("docker", ["rm", "-fv", name]).then(() => undefined)
  await run("docker", [
    "run",
    "--rm",
    "-d",
    "--name",
    name,
    "-e",
    "POSTGRES_PASSWORD",
    "-p",
    "127.0.0.1::5432",
    "--health-cmd",
    "pg_isready -h 127.0.0.1 -U postgres",
    "--health-interval=1s",
    "--health-retries=30",
    // Test data dies with the container, so PostgreSQL skips durability work and keeps it in memory.
    "--tmpfs",
    "/var/lib/postgresql",
    "pgvector/pgvector:1.0.0-pg19-trixie",
    "postgres",
    "-c",
    "fsync=off",
    "-c",
    "synchronous_commit=off",
    "-c",
    "full_page_writes=off"
  ], { env: { ...process.env, POSTGRES_PASSWORD: password } })
  try {
    for (let n = 0; n < 60; n++) {
      const status = (await run("docker", ["inspect", "--format", "{{.State.Health.Status}}", name])).stdout.trim()
      if (status === "healthy") break
      if (status === "unhealthy" || n === 59) throw new Error("Test PostgreSQL did not start")
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    const host = (await run("docker", ["port", name, "5432/tcp"])).stdout.trim()
    if (!/^127\.0\.0\.1:\d+$/.test(host)) throw new Error("Expected loopback PostgreSQL")
    const url = "postgresql://postgres:" + password + "@" + host + "/postgres"
    const connection = database.pipe(
      Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({ DATABASE_URL: url })))
    )
    await Effect.runPromise(
      Effect.gen(function*() {
        const steps = yield* history
        yield* migrate("tide", steps)
        yield* verify("tide", steps)
      }).pipe(Effect.provide(connection), Effect.provide(NodeServices.layer))
    )
    project.provide("tideConnection", url)
    return stop
  } catch (error) {
    await stop()
    throw error
  }
}
