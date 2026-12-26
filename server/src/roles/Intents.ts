/**
 * Persist only references in the same PostgreSQL transaction as the domain write.
 * @stability unstable
 * @since 0.1.0
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import { enqueue } from "@envoyos/runtime/Outbox"
import { make } from "@envoyos/sdk/Jobs"
import { Context, Effect, JsonSchema, Layer, Option, Schema, SchemaRepresentation } from "effect"
import { SqlClient } from "effect/sql"
import { createHash } from "node:crypto"
import { fromString, toUUID } from "typeid-js"

const uuid = Schema.String.check(Schema.isUUID())
const text = Schema.NonEmptyString.check(Schema.isMaxLength(256))
const wake = Schema.Struct({ reminder: uuid, wait: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 5 })) })
const hour = Schema.Struct({ hour: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)) })
/** @internal */
export const references = {
  "capture.parse": Schema.Struct({ capture: uuid }),
  "capture.rebuild": Schema.Struct({ rebuild: uuid, start: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)) }),
  "capture.restore": Schema.Struct({ rebuild: uuid }),
  "capture.arm": hour,
  "capture.resume": hour,
  "media.copy": Schema.Struct({ post: text }),
  "match.judge": Schema.Struct({ post: text, suggestions: Schema.Array(uuid).check(Schema.isMaxLength(10)) }),
  "drift.triage": Schema.Struct({ key: text, operation: text }),
  "window.open": Schema.Struct({ account: uuid, post: text }),
  "reminder.arm": wake,
  "reminder.deliver": wake
}
type Work = typeof references
type Name = keyof Work
/** @internal */
export const storage = [
  "storage.objects.read",
  "storage.objects.write",
  "storage.objects.reserve",
  "storage.objects.publish",
  "storage.objects.delete"
]
/** @internal */
export const optional = ["notifications.send", "telegram.commands", "intelligence.use"]
/** @internal */
export const workerJobs = Object.entries(references).map(([name, input]) => {
  // A restore run again makes no row twice and leaves the rows already back unread.
  const safe = ["capture.parse", "capture.rebuild", "capture.restore", "capture.arm", "media.copy", "reminder.arm"]
    .includes(name)
  // Core starts these from a timer, never from an outbox intent.
  const timed = name === "reminder.deliver" || name === "capture.resume"
  const { schema, definitions } = Schema.toJsonSchemaDocument(input)
  const contract = SchemaRepresentation.fromJsonSchemaDocument(
    JsonSchema.fromSchemaDraft2020_12({ ...schema, $defs: definitions }),
    { patterns: "ignore" }
  )
  return make({
    name,
    input: contract,
    output: Schema.Boolean,
    version: 1,
    timeout: 600000,
    attempts: safe ? 3 : 1,
    retrySafe: safe,
    concurrency: 1,
    outbox: !timed,
    capabilities: name.startsWith("reminder.") || name === "capture.arm"
      ? ["jobs.run", "storage.objects.read"]
      : name.startsWith("capture.") || name === "media.copy"
      ? storage
      : ["storage.objects.read"],
    optionalCapabilities: name === "media.copy"
      ? []
      : name.startsWith("reminder.")
      ? ["notifications.send", "telegram.commands"]
      : optional
  })
})

/** @internal */
export const reference = (id: string) => toUUID(fromString(id))

const writer = Effect.fnUntraced(function*(fixture?: string) {
  const sql = yield* SqlClient.SqlClient
  return Effect.fnUntraced(
    // The same input is asked for once: Core runs each key once. A `generation` asks for it again under a new key, for
    // work whose earlier run ended without its result.
    function*<K extends Exclude<Name, "reminder.deliver" | "capture.resume">>(
      user: string,
      job: K,
      input: Work[K]["Type"],
      generation?: number
    ) {
      const owner = reference(user)
      const current = yield* Effect.serviceOption(InstalledSession)
      const session = Option.getOrUndefined(current)
      const installation = session?.installation ?? fixture
      if (
        !installation || (session && (session.grant || session.actor.kind !== "owner" || session.actor.id !== owner))
      ) {
        return yield* Effect.die(new Error("Tide queued a job without its owner's session"))
      }
      const revision = session
        ? session.revision || (yield* session.invoke("services.background", "revision", null).pipe(Effect.orDie))
        : 1
      if (typeof revision !== "number" || revision < 1) {
        return yield* Effect.die(new Error("Core sent no revision for this installation"))
      }
      const hash = createHash("sha256").update(JSON.stringify(input))
      const key = (generation === undefined ? hash : hash.update("\n" + generation)).digest("hex")
      const request = { job, version: 1, key, input }
      yield* sql.withTransaction(Effect.gen(function*() {
        // A newer grant must never silently reauthorise an older intent.
        const [existing] =
          yield* sql`SELECT revision FROM job_outbox WHERE installation=${installation} AND owner_id=${owner} AND job=${job} AND operation_key=${key}`
        if (!existing) {
          yield* enqueue({ installation, owner, revision, request }).pipe(
            Effect.provideService(SqlClient.SqlClient, sql)
          )
        }
      })).pipe(Effect.orDie)
    }
  )
})

/** @internal */
export class Intents extends Context.Service<Intents, Effect.Success<ReturnType<typeof writer>>>()("tide/Intents") {
  static layer = (fixture?: string) => Layer.effect(Intents, writer(fixture))
}
