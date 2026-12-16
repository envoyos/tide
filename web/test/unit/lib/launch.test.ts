import { assert, it } from "@effect/vitest"
import { Forbidden, RateLimited } from "@envoyos/tide-domain/Errors"
import { Cause, Option } from "effect"
import { AsyncResult, AtomRegistry } from "effect/reactivity"

import { duringRefresh, seed, take } from "../../../src/lib/launch.ts"

it("a later grant cannot reuse display preferences and a refresh cannot replay the launch snapshot", () => {
  const owner = AtomRegistry.make()
  const next = AtomRegistry.make()
  seed(owner, { preferences: { theme: "dark" } })
  assert.isUndefined(take(next, "preferences"))
  assert.deepStrictEqual(take(owner, "preferences"), { theme: "dark" })
  assert.isUndefined(take(owner, "preferences"))
  owner.dispose()
  next.dispose()
})

it("keeps the previous workspace through throttling and hides it when access is refused", () => {
  const previous = AsyncResult.success("account")
  const refresh = (error: RateLimited | Forbidden) =>
    duringRefresh(AsyncResult.failure(Cause.fail(error), { previousSuccess: Option.some(previous) }))
  assert.strictEqual(refresh(new RateLimited({ retryAfterSeconds: 1 })), previous)
  assert.isTrue(AsyncResult.isFailure(refresh(new Forbidden({ reason: "missingScope" }))))
})
