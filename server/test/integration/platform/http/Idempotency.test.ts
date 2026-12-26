import { assert, it, layer } from "@effect/vitest"
import { DeviceId, UserId } from "@envoyos/tide-domain/Ids"
import { and, eq } from "drizzle-orm"
import { DateTime, Duration, Effect, Layer } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import * as TestClock from "effect/testing/TestClock"
import { randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { Database } from "../../../../src/platform/db/Database.ts"
import { DatabaseError, mapDatabaseErrors } from "../../../../src/platform/db/DatabaseError.ts"
import { BODY_LIMIT_BYTES } from "../../../../src/platform/http/BodyLimit.ts"
import { Callers, LiveCredentials } from "../../../../src/platform/http/Caller.ts"
import { Idempotency, IDEMPOTENCY_TTL } from "../../../../src/platform/http/Idempotency.ts"
import { idempotencyKeys } from "../../../../src/platform/http/tables.ts"
import { LIMITS, RateLimiterLive } from "../../../../src/platform/ratelimit/RateLimits.ts"
import { withRequestLimits } from "../../../../src/roles/Api.ts"
import { TestDatabase } from "../../../utils/TestStores.ts"

// Moves a key's claim back in time, as if its first request started `ago`.
const claimedAgo = Effect.fnUntraced(function*(caller: string, key: string, ago: Duration.Input) {
  const db = yield* Database
  yield* db.update(idempotencyKeys)
    .set({ createdAt: DateTime.subtractDuration(yield* DateTime.now, ago) })
    .where(and(eq(idempotencyKeys.caller, caller), eq(idempotencyKeys.key, key)))
})

const TestIdempotency = Idempotency.layer.pipe(Layer.provideMerge(TestDatabase))

// One write route behind the API's own middleware, called by one live device.
const serve = (
  route: Effect.Effect<HttpServerResponse.HttpServerResponse>,
  idempotency: Layer.Layer<Idempotency, unknown> = TestIdempotency
) => {
  const owner = UserId.make(fromUUID(randomUUID(), "user"))
  const routes = withRequestLimits(HttpRouter.add("POST", "/tide/notes", route)).pipe(
    Layer.provide([idempotency, RateLimiterLive]),
    Layer.provide(Callers.layer),
    Layer.provide(Layer.succeed(LiveCredentials, {
      resolve: () =>
        Effect.succeed({
          id: owner,
          scopes: ["write"],
          via: { _tag: "Device", device: DeviceId.make(fromUUID(randomUUID(), "device")) }
        })
    }))
  )

  return Effect.acquireRelease(
    Effect.sync(() => HttpRouter.toWebHandler(routes, { disableLogger: true })),
    ({ dispose }) => Effect.promise(dispose)
  ).pipe(
    Effect.map(({ handler }) => (key: string, body: string | ReadableStream = "{}") =>
      Effect.promise(() =>
        handler(
          new Request("https://tide.example.org/tide/notes", {
            method: "POST",
            body,
            duplex: "half",
            headers: { authorization: "Bearer device", "idempotency-key": key }
          })
        )
      )
    )
  )
}

it.effect("replays a kept reply and refuses the key for another body", () =>
  Effect.gen(function*() {
    let runs = 0
    const post = yield* serve(Effect.sync(() => HttpServerResponse.text(`run ${++runs}`, { status: 201 })))

    assert.strictEqual((yield* post("a")).status, 201)
    const again = yield* post("a")

    assert.strictEqual(again.status, 201)
    assert.strictEqual(again.headers.get("idempotent-replayed"), "true")
    assert.strictEqual(yield* Effect.promise(() => again.text()), "run 1")
    assert.strictEqual((yield* post("a", "{\"other\":true}")).status, 422)
    assert.strictEqual(runs, 1)
  }))

it.effect("runs a retry again after a 503 and keeps a 500", () =>
  Effect.gen(function*() {
    const statuses = [503, 200, 500, 200]
    let runs = 0
    const post = yield* serve(Effect.sync(() => HttpServerResponse.empty({ status: statuses[runs++]! })))

    assert.strictEqual((yield* post("busy")).status, 503)
    assert.strictEqual((yield* post("busy")).status, 200)
    assert.strictEqual((yield* post("broken")).status, 500)
    const replayed = yield* post("broken")

    assert.strictEqual(replayed.status, 500)
    assert.strictEqual(replayed.headers.get("idempotent-replayed"), "true")
    assert.strictEqual(runs, 3)
  }))

it.effect("never keeps a rate limit refusal", () =>
  Effect.gen(function*() {
    let runs = 0
    const post = yield* serve(Effect.sync(() => {
      runs++
      return HttpServerResponse.empty({ status: 204 })
    }))

    yield* Effect.forEach(
      Array.from({ length: LIMITS.write.limit }, (_, index) => index),
      (index) => post(`fill ${index}`),
      { concurrency: 5 }
    )
    assert.strictEqual((yield* post("late")).status, 429)
    const again = yield* post("late")

    assert.strictEqual(again.status, 429)
    assert.isNull(again.headers.get("idempotent-replayed"))
    assert.strictEqual(runs, LIMITS.write.limit)
  }))

it.effect("answers Unavailable when the keys can't be read, and the reply when it can't be kept", () =>
  Effect.gen(function*() {
    const down = new DatabaseError({ reason: "unavailable", cause: new Error("connection lost") })
    let runs = 0
    const route = Effect.sync(() => HttpServerResponse.text(`run ${++runs}`, { status: 201 }))
    const unreadable = yield* serve(route, Layer.mock(Idempotency)({ claim: () => Effect.fail(down) }))
    const unkept = yield* serve(
      route,
      Layer.mock(Idempotency)({ claim: () => Effect.succeed({ _tag: "Claimed" }), keep: () => Effect.fail(down) })
    )

    const refused = yield* unreadable("a")
    const answered = yield* unkept("a")

    assert.strictEqual(refused.status, 503)
    assert.deepStrictEqual(yield* Effect.promise(() => refused.json()), {
      _tag: "Unavailable",
      dependency: "database",
      retryAfterSeconds: null
    })
    assert.strictEqual(answered.status, 201)
    assert.strictEqual(yield* Effect.promise(() => answered.text()), "run 1")
  }))

it.effect("answers PayloadTooLarge only for a body over its limit, not for one that broke off", () =>
  Effect.gen(function*() {
    let runs = 0
    const post = yield* serve(Effect.sync(() => HttpServerResponse.text(`run ${++runs}`, { status: 201 })))

    // Streamed, so neither request declares its length up front.
    const broken = yield* post(
      "a",
      new ReadableStream({ start: (controller) => controller.error(new Error("connection reset")) })
    )
    const oversized = yield* post("b", new Blob([new Uint8Array(BODY_LIMIT_BYTES + 1)]).stream())

    assert.strictEqual(broken.status, 400)
    assert.strictEqual(oversized.status, 413)
    assert.strictEqual(runs, 0)
  }))

layer(TestIdempotency)("Idempotency", (it) => {
  const reply = { status: 201, contentType: "text/plain", body: new TextEncoder().encode("kept") }

  it.effect("claims a key once, reports it running, then replays its reply", () =>
    Effect.gen(function*() {
      const idempotency = yield* Idempotency
      const caller = randomUUID()

      assert.strictEqual((yield* idempotency.claim(caller, "a", "hash"))._tag, "Claimed")
      assert.strictEqual((yield* idempotency.claim(caller, "a", "hash"))._tag, "Running")
      assert.strictEqual((yield* idempotency.claim(randomUUID(), "a", "hash"))._tag, "Claimed")
      yield* idempotency.keep(caller, "a", reply)
      const replay = yield* idempotency.claim(caller, "a", "hash")

      assert.strictEqual(replay._tag, "Replay")
      if (replay._tag !== "Replay") return
      assert.strictEqual(replay.reply.status, 201)
      assert.strictEqual(replay.reply.contentType, "text/plain")
      assert.strictEqual(new TextDecoder().decode(replay.reply.body), "kept")
      assert.strictEqual((yield* idempotency.claim(caller, "a", "other"))._tag, "Mismatch")
    }))

  it.effect("gives one of two concurrent claims the key", () =>
    Effect.gen(function*() {
      const idempotency = yield* Idempotency
      const caller = randomUUID()

      const claims = yield* Effect.all([
        idempotency.claim(caller, "a", "hash"),
        idempotency.claim(caller, "a", "hash")
      ], { concurrency: 2 })

      assert.deepStrictEqual(claims.map((claim) => claim._tag).sort(), ["Claimed", "Running"])
    }))

  it.effect("claims a key again after release, and after its day", () =>
    Effect.gen(function*() {
      const idempotency = yield* Idempotency
      const caller = randomUUID()
      yield* idempotency.claim(caller, "released", "hash")
      yield* idempotency.release(caller, "released")
      yield* idempotency.claim(caller, "expired", "hash")
      yield* idempotency.keep(caller, "expired", reply)

      const released = yield* idempotency.claim(caller, "released", "other")
      yield* TestClock.adjust(IDEMPOTENCY_TTL)
      const lastMoment = yield* idempotency.claim(caller, "expired", "other")
      yield* TestClock.adjust(Duration.millis(1))
      const expired = yield* idempotency.claim(caller, "expired", "other")

      assert.strictEqual(released._tag, "Claimed")
      assert.strictEqual(lastMoment._tag, "Mismatch")
      assert.strictEqual(expired._tag, "Claimed")
      // Claiming again drops the old reply: the new request runs.
      assert.strictEqual((yield* idempotency.claim(caller, "expired", "other"))._tag, "Running")
    }))

  it.effect("sweeps only the keys past their day", () =>
    Effect.gen(function*() {
      const db = yield* Database
      const idempotency = yield* Idempotency
      const caller = randomUUID()
      yield* idempotency.claim(caller, "old", "hash")
      yield* TestClock.adjust(Duration.hours(2))
      yield* idempotency.claim(caller, "new", "hash")
      yield* TestClock.adjust(Duration.subtract(IDEMPOTENCY_TTL, Duration.hours(1)))

      yield* idempotency.sweep
      const left = yield* db.select({ key: idempotencyKeys.key }).from(idempotencyKeys)
        .where(eq(idempotencyKeys.caller, caller))

      assert.deepStrictEqual(left, [{ key: "new" }])
    }))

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
