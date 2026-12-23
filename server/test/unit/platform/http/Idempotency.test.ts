import { assert, it } from "@effect/vitest"
import { DeviceId, UserId } from "@envoyos/tide-domain/Ids"
import { Effect, Layer } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { DatabaseError } from "../../../../src/platform/db/DatabaseError.ts"
import { Callers, LiveCredentials } from "../../../../src/platform/http/Caller.ts"
import { type Claim, Idempotency, type KeptReply } from "../../../../src/platform/http/Idempotency.ts"
import { LIMITS, RateLimiterLive } from "../../../../src/platform/ratelimit/RateLimits.ts"
import { withRequestLimits } from "../../../../src/roles/Api.ts"

// Keys in memory with the claim rules of the Postgres store, without the day's expiry.
const MemoryIdempotency = Layer.sync(Idempotency, () => {
  const keys = new Map<string, { readonly hash: string; reply?: KeptReply }>()
  return Idempotency.of({
    claim: (caller, key, hash) =>
      Effect.sync((): Claim => {
        const kept = keys.get(caller + key)
        if (kept === undefined) {
          keys.set(caller + key, { hash })
          return { _tag: "Claimed" }
        }
        if (kept.hash !== hash) return { _tag: "Mismatch" }
        return kept.reply === undefined ? { _tag: "Running" } : { _tag: "Replay", reply: kept.reply }
      }),
    keep: (caller, key, reply) =>
      Effect.sync(() => {
        keys.set(caller + key, { ...keys.get(caller + key)!, reply })
      }),
    release: (caller, key) =>
      Effect.sync(() => {
        keys.delete(caller + key)
      }),
    sweep: Effect.void
  })
})

// One write route behind the API's own middleware, called by one live device.
const serve = (
  route: Effect.Effect<HttpServerResponse.HttpServerResponse>,
  idempotency: Layer.Layer<Idempotency> = MemoryIdempotency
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
  ).pipe(Effect.map(({ handler }) => (key: string, body = "{}") =>
    Effect.promise(() =>
      handler(
        new Request("https://tide.example.org/tide/notes", {
          method: "POST",
          body,
          headers: { authorization: "Bearer device", "idempotency-key": key }
        })
      )
    )
  ))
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

    for (let index = 0; index < LIMITS.write.limit; index++) yield* post(`fill ${index}`)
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
