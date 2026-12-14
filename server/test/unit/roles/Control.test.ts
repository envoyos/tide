import { assert, it } from "@effect/vitest"
import { Effect, Exit, Fiber } from "effect"

import { isolated } from "../../../src/roles/Control.ts"

it.effect("a failing cron does not stop the next one", () =>
  Effect.gen(function*() {
    const ran: Array<string> = []

    yield* isolated("first", Effect.fail("store down"))
    yield* isolated("second", Effect.die(new Error("storage down")))
    yield* isolated("third", Effect.sync(() => ran.push("third")))

    assert.deepStrictEqual(ran, ["third"])
  }))

it.effect("passes interruption through", () =>
  Effect.gen(function*() {
    const fiber = yield* Effect.forkChild(isolated("slow", Effect.never))
    yield* Effect.yieldNow

    assert.isTrue(Exit.hasInterrupts(yield* Fiber.interrupt(fiber).pipe(Effect.andThen(Fiber.await(fiber)))))
  }))
