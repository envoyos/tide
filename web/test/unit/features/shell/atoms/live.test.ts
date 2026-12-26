// The live stream's reconnect and stop rules, against the preview's mock stream. Its waits (a heartbeat's silence, the
// backoff between attempts) run on the test's clock.
import { assert, describe, it } from "@effect/vitest"
import type { LiveMode } from "@envoyos/tide-preview/store"
import { PreviewApi } from "@envoyos/tide-preview/testing/PreviewApi"
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import * as Stream from "effect/Stream"
import * as TestClock from "effect/testing/TestClock"

import { accountsAtom } from "../../../../../src/atoms/accounts.ts"
import { type Connection, connectionAtom, liveEventAtom } from "../../../../../src/features/shell/atoms/live.ts"
import { PreviewAtoms } from "../../../../utils/PreviewAtoms.ts"

// Every atom runtime reads its clock from here, and each test points it at its own test clock.
let clock: TestClock.TestClock | undefined
Atom.runtime.addGlobalLayer(Layer.effect(Clock.Clock, Effect.sync(() => clock!)))

/** The stream connected, with its states recorded and `accounts` (a live query) mounted. */
const connected = (mode: LiveMode) =>
  Effect.gen(function*() {
    clock = yield* TestClock.testClockWith(Effect.succeed)
    const { store } = yield* PreviewApi
    const { registry, requests } = yield* PreviewAtoms
    const states: Array<Connection> = []
    store.set("live", mode)
    yield* Effect.acquireRelease(
      Effect.sync(() => registry.subscribe(connectionAtom, (state) => states.push(state), { immediate: true })),
      (cancel) => Effect.sync(cancel)
    )
    yield* AtomRegistry.mount(registry, accountsAtom)
    yield* AtomRegistry.mount(registry, liveEventAtom)
    const reads = (path: string) => requests.filter((url) => url.pathname === path).length
    // Each change once: a heartbeat sets `live` again.
    const changes = () => states.filter((state, index) => state !== states[index - 1])
    return { store, registry, reads, changes }
  })

/** Waits for the stream to reach `state`. */
const reaches = (state: Connection) =>
  Effect.gen(function*() {
    const { registry } = yield* PreviewAtoms
    yield* AtomRegistry.toStream(registry, connectionAtom).pipe(Stream.filter((each) => each === state), Stream.runHead)
  })

/** Waits until the stream's next attempt or timeout sleeps on the test clock, `ms` from now, then moves past it. */
const passes = (ms: number) =>
  Effect.gen(function*() {
    const at = clock!.currentTimeMillisUnsafe() + ms
    // The stream registers its sleep a few turns after the state it set: give those turns, never wall time.
    while (!clock!.stateUnsafe().sleeps.some(([timestamp]) => timestamp === at)) {
      yield* Effect.promise(() => new Promise((resolve) => setImmediate(resolve)))
    }
    yield* TestClock.adjust(ms)
  })

describe("liveEventAtom", () => {
  it.effect("a stream that ends says so, reconnects a second later and reads every live query again, once", () =>
    Effect.gen(function*() {
      const { store, reads, changes } = yield* connected("connected")
      const { requested } = yield* PreviewAtoms
      yield* reaches("live")
      const accounts = requested("/tide/accounts")

      store.bounce()
      yield* reaches("reconnecting")
      yield* passes(1_000)
      yield* reaches("live")
      yield* accounts

      assert.deepStrictEqual(changes(), ["connecting", "live", "reconnecting", "live"])
      assert.deepStrictEqual([reads("/tide/events"), reads("/tide/accounts")], [2, 2])
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))

  it.effect("a stream silent for three heartbeats counts as dropped and reconnects", () =>
    Effect.gen(function*() {
      const { reads, changes } = yield* connected("connected")
      const { requested } = yield* PreviewAtoms
      yield* reaches("live")
      const reconnected = requested("/tide/events")

      yield* passes(75_000)
      yield* reaches("reconnecting")
      yield* passes(1_000)
      yield* reconnected
      yield* reaches("live")

      assert.deepStrictEqual(changes(), ["connecting", "live", "reconnecting", "live"])
      assert.strictEqual(reads("/tide/events"), 2)
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))

  it.effect.each(
    [
      ["a build the server no longer speaks to", "outdated", "outdated"],
      ["a session that ended", "signedOut", "signedOut"]
    ] as const
  )("%s stops the stream", ([, mode, state]) =>
    Effect.gen(function*() {
      const { reads, changes } = yield* connected(mode)
      yield* reaches(state)

      yield* TestClock.adjust("1 hour")

      assert.deepStrictEqual(changes(), ["connecting", state])
      assert.deepStrictEqual([reads("/tide/events"), clock!.stateUnsafe().sleeps], [1, []])
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))
})
