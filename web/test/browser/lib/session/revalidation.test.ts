import { afterEach, assert, describe, it } from "@effect/vitest"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as TestClock from "effect/testing/TestClock"

import { type Checked, revalidate } from "../../../../src/lib/session/revalidation.ts"

const comeBack = Effect.sync(() => window.dispatchEvent(new Event("focus"))).pipe(Effect.andThen(Effect.yieldNow))

/** Watches a server that gives `answers` in order, then the last one again. */
const watch = Effect.fnUntraced(function*(
  answers: ReadonlyArray<Checked>,
  options?: { readonly every?: Duration.Duration }
) {
  let checks = 0
  const check = Effect.sync(() => answers[Math.min(checks++, answers.length - 1)]!)
  const fiber = yield* Effect.forkScoped(revalidate(check, options))
  yield* Effect.yieldNow

  return { checks: () => checks, fiber }
})

afterEach(() => {
  document.body.hidden = false
})

describe("revalidate", () => {
  it.effect("a server that stays down: tries again after 1, 2, 4, 8, 16, then every 30 seconds", () =>
    Effect.gen(function*() {
      const { checks } = yield* watch(["unanswered"])
      yield* comeBack

      const after: Array<number> = []
      for (const seconds of [1, 2, 4, 8, 16, 30, 30]) {
        yield* TestClock.adjust(Duration.seconds(seconds))
        after.push(checks())
      }
      yield* TestClock.adjust("29 seconds")

      assert.deepStrictEqual([after, checks()], [[2, 3, 4, 5, 6, 7, 8], 8])
    }))

  it.effect("coming back during the wait: tries at once", () =>
    Effect.gen(function*() {
      const { checks } = yield* watch(["unanswered"])
      yield* comeBack
      yield* comeBack

      assert.strictEqual(checks(), 2)
    }))

  it.effect("once answered: asks no more, and the next outage starts again from 1 second", () =>
    Effect.gen(function*() {
      const { checks } = yield* watch(["unanswered", "unanswered", "current", "unanswered"])
      yield* comeBack
      yield* TestClock.adjust("1 second")
      yield* TestClock.adjust("2 seconds")
      yield* TestClock.adjust("1 minute")
      yield* comeBack
      yield* TestClock.adjust("1 second")

      assert.strictEqual(checks(), 5)
    }))

  it.effect("with a period: checks a tab nobody leaves", () =>
    Effect.gen(function*() {
      const { checks } = yield* watch(["current"], { every: Duration.minutes(1) })
      yield* TestClock.adjust("2 minutes")

      assert.strictEqual(checks(), 2)
    }))

  it.effect("a page that is over: stops watching", () =>
    Effect.gen(function*() {
      const { checks, fiber } = yield* watch(["over"])
      yield* comeBack
      yield* Fiber.join(fiber)
      yield* comeBack

      assert.strictEqual(checks(), 1)
    }))
})
