import { assert, layer } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { InstallationId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { type Cause, Context, Effect, Layer, PubSub, Queue, Stream } from "effect"
import { LiveEvents } from "../../../../src/modules/events/LiveEvents.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

// Each build is one process's LiveEvents: its own local subscribers over the shared database.
const process = Layer.build(Layer.fresh(LiveEvents.layer)).pipe(Effect.map(Context.get(LiveEvents)))

const open = Effect.fnUntraced(function*(live: LiveEvents["Service"], userId: UserId, allowed = () => true) {
  const wakes = yield* PubSub.unbounded<number>()
  const received = yield* Queue.unbounded<LiveEvent, Cause.Done>()
  yield* live.watch(userId).pipe(
    Stream.runForEach((event) => Queue.offer(received, event)),
    Effect.andThen(Queue.end(received)),
    Effect.provideService(InstalledSession, {
      actor: { id: PrincipalId.make(crypto.randomUUID()), kind: "owner", fresh: false },
      installation: InstallationId.make(crypto.randomUUID()),
      revision: 1,
      name: "Tide",
      csrf: "test",
      check: () =>
        Effect.sync(() => ({ decision: allowed() ? "allow" : "deny", reason: "test", source: "test" } as const)),
      invoke: () => Effect.die("Unexpected provider request"),
      revocations: PubSub.subscribe(wakes)
    }),
    Effect.forkScoped
  )
  // A stream opens with a refresh: whatever changed before it subscribed is read again.
  assert.deepStrictEqual(yield* Queue.take(received), LiveEvent.cases.Refresh.make({}))
  return { next: Queue.take(received), wake: PubSub.publish(wakes, 1), ended: Queue.await(received) }
})

layer(TestFeatures)("LiveEvents", (it) => {
  it.effect("a change in this process names what changed, for its owner only", () =>
    Effect.scoped(Effect.gen(function*() {
      const live = yield* process
      const { user } = yield* ownerFixture
      const { user: other } = yield* ownerFixture
      const stream = yield* open(live, user.id)

      yield* live.publish(other.id, "memory.changed")
      yield* live.publish(user.id, "suggestion.created")

      assert.deepStrictEqual(yield* stream.next, LiveEvent.cases.Changed.make({ change: "suggestion.created" }))
    })))

  it.effect("a change in another process reaches an open stream as a refresh", () =>
    Effect.scoped(Effect.gen(function*() {
      const api = yield* process
      const worker = yield* process
      const { user } = yield* ownerFixture
      const stream = yield* open(api, user.id)

      yield* worker.publish(user.id, "capture.parsed")
      // The minute's recheck, or Core's push, wakes an idle stream.
      yield* stream.wake

      assert.deepStrictEqual(yield* stream.next, LiveEvent.cases.Refresh.make({}))
    })))

  it.effect("a stream ends when the owner loses access", () =>
    Effect.scoped(Effect.gen(function*() {
      const live = yield* process
      const { user } = yield* ownerFixture
      let allowed = true
      const stream = yield* open(live, user.id, () => allowed)

      allowed = false
      yield* stream.wake

      yield* stream.ended
    })))
})
