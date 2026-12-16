import { assert, it } from "@effect/vitest"
import { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import { UserId } from "@envoyos/tide-domain/Ids"
import { Effect, Option, Stream } from "effect"
import { typeid } from "typeid-js"
import { LiveEvents } from "../../../../src/modules/events/LiveEvents.ts"

it.live("delivers only local changes for the subscribed owner without PostgreSQL", () =>
  Effect.scoped(Effect.gen(function*() {
    const events = yield* LiveEvents
    const owner = UserId.make(typeid("user").toString())
    const changes = yield* events.subscribe(owner)
    yield* events.publish(UserId.make(typeid("user").toString()), LiveEvent.cases.DevicePaired.make({}))
    yield* events.publish(owner, LiveEvent.cases.Refresh.make({}))
    assert.deepStrictEqual(Option.getOrThrow(yield* Stream.runHead(changes)), { _tag: "Refresh" })
  })).pipe(Effect.provide(LiveEvents.layer), Effect.timeout("2 seconds")))
