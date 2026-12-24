import { assert, layer } from "@effect/vitest"
import { type Deliver, dispatch } from "@envoyos/runtime/Outbox"
import { type CaptureId, DeviceId, type UserId } from "@envoyos/tide-domain/Ids"
import { eq } from "drizzle-orm"
import * as Clock from "effect/Clock"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import { SqlClient } from "effect/sql"
import * as TestClock from "effect/testing/TestClock"
import { randomUUID } from "node:crypto"

import { Captures } from "../../../src/modules/capture/Captures.ts"
import { captures } from "../../../src/modules/capture/tables.ts"
import { Database } from "../../../src/platform/db/Database.ts"
import { reference } from "../../../src/roles/Intents.ts"
import { responseRecord, upload } from "../../fixtures/Captures.ts"
import { ownerFixture } from "../../fixtures/Users.ts"
import { TestFeatures } from "../../utils/TestFeatures.ts"
import { coreDown, drain } from "../../utils/TestWork.ts"

const device = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")

// Every background job takes the same path: the service commits an intent, the outbox delivers it to Core, and Core
// leases its run to the worker. A capture's parse stands for them all.
layer(TestFeatures)("Background work", (it) => {
  const receive = Effect.fnUntraced(function*(user: UserId, at = 0) {
    return yield* (yield* Captures).receive(user, device, upload([responseRecord("HomeTimeline", { capturedAt: at })]))
  })

  const statusOf = Effect.fnUntraced(function*(capture: CaptureId) {
    const [row] = yield* (yield* Database).select({ status: captures.status }).from(captures)
      .where(eq(captures.id, capture))
    return row?.status
  })

  const intentsOf = Effect.fnUntraced(function*(user: string) {
    const sql = yield* SqlClient.SqlClient
    return yield* sql<
      {
        installation: string
        job: string
        key: string
        attempts: number
        reason: string | null
        due: number | null
        run: string | null
      }
    >`SELECT installation, job, operation_key AS key, attempts, reason, due::float8 AS due, run_id AS run
      FROM job_outbox WHERE owner_id=${reference(user)} ORDER BY operation_key`
  })

  const parsesOf = (user: string) =>
    Effect.map(intentsOf(user), (intents) => intents.filter(({ job }) => job === "capture.parse"))

  it.effect("a committed intent is delivered once, and its run does the work once", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const { captureId } = yield* receive(user.id)

      const ran = yield* drain(user.id, "capture.parse")
      const again = yield* drain(user.id, "capture.parse")
      const intents = yield* parsesOf(user.id)

      assert.deepStrictEqual([ran, again, yield* statusOf(captureId)], [1, 0, "parsed"])
      assert.deepStrictEqual(intents.map(({ attempts, reason, due }) => [attempts, reason, due]), [[1, null, null]])
      assert.isNotNull(intents[0]!.run)
    }))

  it.effect("Core down: the intent waits out its backoff, then is delivered under the same key and runs once", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const { captureId } = yield* receive(user.id)
      yield* coreDown(true)

      const refused = yield* drain(user.id, "capture.parse")
      const [waiting] = yield* parsesOf(user.id)
      const now = yield* Clock.currentTimeMillis
      yield* coreDown(false)
      const early = yield* drain(user.id, "capture.parse")
      yield* TestClock.adjust("1 second")
      const ran = yield* drain(user.id, "capture.parse")
      const [delivered] = yield* parsesOf(user.id)

      assert.deepStrictEqual([refused, early, ran], [0, 0, 1])
      assert.deepStrictEqual([waiting!.attempts, waiting!.reason, waiting!.due! - now], [1, "Unavailable", 1000])
      assert.deepStrictEqual([delivered!.key, delivered!.attempts, delivered!.reason], [waiting!.key, 2, null])
      assert.strictEqual(yield* statusOf(captureId), "parsed")
    }))

  it.effect("two dispatchers racing over the same intents deliver each one once", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      for (let at = 0; at < 5; at++) yield* receive(user.id, at)
      const { installation } = (yield* intentsOf(user.id))[0]!
      const delivered: Array<string> = []
      const holding = yield* Deferred.make<void>()
      const released = yield* Deferred.make<void>()
      const deliver = (hold: boolean): Deliver => (intent) =>
        Effect.gen(function*() {
          if (hold) {
            yield* Deferred.succeed(holding, undefined)
            yield* Deferred.await(released)
          }
          delivered.push(intent.request.key)
          return randomUUID()
        })

      // The first holds its claims undelivered while the second claims.
      const first = yield* Effect.forkChild(dispatch(installation, deliver(true)))
      yield* Deferred.await(holding)
      const second = yield* dispatch(installation, deliver(false))
      yield* Deferred.succeed(released, undefined)
      const claimed = yield* Fiber.join(first)
      const intents = yield* intentsOf(user.id)

      // Five parses and the ask to arm the hour's resume timer: a dispatcher claims at most four.
      assert.deepStrictEqual([claimed, second], [4, 2])
      assert.deepStrictEqual(delivered.toSorted(), intents.map(({ key }) => key).toSorted())
      assert.isTrue(intents.every(({ attempts, run }) => attempts === 1 && run !== null))
    }))
})
