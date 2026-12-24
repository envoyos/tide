import { assert, describe, it } from "@effect/vitest"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Fiber from "effect/Fiber"
import * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"

import { writeIsolated } from "../../../src/lib/isolatedWrite.ts"

describe("writeIsolated", () => {
  it.effect("overlapping writes each finish and answer with their own result", () =>
    Effect.gen(function*() {
      const registry = AtomRegistry.make()
      const started = yield* Deferred.make<void>()
      const release = yield* Deferred.make<void>()
      // A starts and waits until B has finished: on one shared atom, B would interrupt it.
      const make = () =>
        Atom.fn(Effect.fnUntraced(function*(id: string) {
          if (id === "A") yield* Deferred.succeed(started, undefined).pipe(Effect.andThen(Deferred.await(release)))
          return id
        }))

      const a = yield* Effect.forkChild(Effect.promise(() => writeIsolated(registry, make, "A")))
      yield* Deferred.await(started)
      const b = yield* Effect.promise(() => writeIsolated(registry, make, "B"))
      yield* Deferred.succeed(release, undefined)

      assert.deepStrictEqual([yield* Fiber.join(a), b], [Exit.succeed("A"), Exit.succeed("B")])
    }))

  it.effect("answers a failed write with its own failure", () =>
    Effect.gen(function*() {
      const registry = AtomRegistry.make()
      const make = () => Atom.fn((id: string) => id === "bad" ? Effect.fail("refused") : Effect.succeed(id))

      const [bad, good] = yield* Effect.all([
        Effect.promise(() => writeIsolated(registry, make, "bad")),
        Effect.promise(() => writeIsolated(registry, make, "good"))
      ], { concurrency: 2 })

      assert.deepStrictEqual([bad, good], [Exit.fail("refused"), Exit.succeed("good")])
    }))
})
