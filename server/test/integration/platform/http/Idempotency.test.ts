import { assert, layer } from "@effect/vitest"
import { and, eq } from "drizzle-orm"
import { DateTime, Duration, Effect, Layer } from "effect"
import { randomUUID } from "node:crypto"

import { Database } from "../../../../src/platform/db/Database.ts"
import { mapDatabaseErrors } from "../../../../src/platform/db/DatabaseError.ts"
import { Idempotency } from "../../../../src/platform/http/Idempotency.ts"
import { idempotencyKeys } from "../../../../src/platform/http/tables.ts"
import { TestDatabase } from "../../../utils/TestStores.ts"

// Moves a key's claim back in time, as if its first request started `ago`.
const claimedAgo = Effect.fnUntraced(function*(caller: string, key: string, ago: Duration.Input) {
  const db = yield* Database
  yield* db.update(idempotencyKeys)
    .set({ createdAt: DateTime.subtractDuration(yield* DateTime.now, ago) })
    .where(and(eq(idempotencyKeys.caller, caller), eq(idempotencyKeys.key, key)))
})

layer(Idempotency.layer.pipe(Layer.provideMerge(TestDatabase)))("Idempotency", (it) => {
  it.effect("a first request that died frees its key after the lease; one still running holds it", () =>
    Effect.gen(function*() {
      const idempotency = yield* Idempotency
      const caller = randomUUID()
      yield* idempotency.claim(caller, "running", "a")
      yield* idempotency.claim(caller, "died", "a")

      yield* claimedAgo(caller, "running", Duration.minutes(1))
      yield* claimedAgo(caller, "died", Duration.minutes(11))

      assert.deepStrictEqual(
        [(yield* idempotency.claim(caller, "running", "a"))._tag, (yield* idempotency.claim(caller, "died", "a"))._tag],
        ["Running", "Claimed"]
      )
    }))

  it.effect("a kept reply replays for its day, past the lease", () =>
    Effect.gen(function*() {
      const idempotency = yield* Idempotency
      const caller = randomUUID()
      yield* idempotency.claim(caller, "kept", "a")
      yield* idempotency.keep(caller, "kept", { status: 201, contentType: "text/plain", body: new Uint8Array([1]) })

      yield* claimedAgo(caller, "kept", Duration.hours(1))

      assert.strictEqual((yield* idempotency.claim(caller, "kept", "a"))._tag, "Replay")
    }))

  it.effect("a second insert of a key fails with the unique violation of its primary key", () =>
    Effect.gen(function*() {
      const db = yield* Database
      const row = { caller: randomUUID(), key: "twice", hash: "a", createdAt: yield* DateTime.now }
      yield* db.insert(idempotencyKeys).values(row)

      const collided = yield* db.insert(idempotencyKeys).values(row).pipe(mapDatabaseErrors, Effect.flip)

      assert.deepStrictEqual([collided.reason, collided.constraint], ["uniqueViolation", "idempotency_keys_pkey"])
    }))
})
