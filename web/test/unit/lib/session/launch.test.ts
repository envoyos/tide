import { assert, describe, it } from "@effect/vitest"
import { SignedIn } from "@envoyos/tide-domain/api/AuthApi"
import { Forbidden, RateLimited } from "@envoyos/tide-domain/Errors"
import { UserId } from "@envoyos/tide-domain/Ids"
import { Launch } from "@envoyos/tide-domain/Launch"
import { User } from "@envoyos/tide-domain/users/User"
import { Cause, DateTime, Effect, Option, Schema } from "effect"
import { AsyncResult, AtomRegistry } from "effect/reactivity"

import { readIdentity } from "../../../../src/lib/session/identity.ts"
import { duringRefresh, seed, take } from "../../../../src/lib/session/launch.ts"

const current = new SignedIn({
  user: new User({
    id: UserId.make("user_01m9d3xr80f8dr5gymwqvafe69"),
    name: "Maya Okafor",
    createdAt: DateTime.makeUnsafe(Date.UTC(2026, 8, 29))
  }),
  scopes: ["read", "write"],
  via: "session"
})

// A bootstrap as the platform sends it, for an owner or a guest of the installation.
const bootstrapOf = (kind: "owner" | "guest") => ({
  version: 1,
  actor: { id: "5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9", kind, fresh: true },
  csrf: "csrf",
  installation: "2b4c6d8e-1f3a-4b5c-8d7e-9f0a1b2c3d4e",
  grants: ["tide.read"],
  revision: "1",
  display: { revision: 0, values: {} },
  summary: Schema.encodeSync(Launch)({ name: "Tide", current, selected: [] })
})

const respond = (status: number, body?: unknown) =>
  Promise.resolve(new Response(typeof body === "string" ? body : JSON.stringify(body ?? null), { status }))

describe("readIdentity", () => {
  it.effect.each(
    [
      ["signed out", 401, undefined, "signedOut"],
      ["refused", 403, undefined, "guest"],
      ["another release", 409, undefined, "outdated"],
      ["throttled", 429, undefined, "unavailable"],
      ["down", 503, undefined, "unavailable"],
      ["a page that isn't a bootstrap", 200, "<html></html>", "outdated"],
      ["a guest of the installation", 200, bootstrapOf("guest"), "guest"]
    ] as const
  )("%s: %s", ([, status, body, expected]) =>
    Effect.gen(function*() {
      const identity = yield* readIdentity("/auth/bootstrap", respond(status, body))

      assert.strictEqual(identity, expected)
    }))

  it.effect("the owner: the session, with the launch summary decoded", () =>
    Effect.gen(function*() {
      const identity = yield* readIdentity("/auth/bootstrap", respond(200, bootstrapOf("owner")))

      assert.deepStrictEqual(
        typeof identity === "string" ? identity : [identity.actor.kind, identity.summary.current],
        ["owner", current]
      )
    }))
})

it("a later grant cannot reuse display preferences and a refresh cannot replay the launch snapshot", () => {
  const owner = AtomRegistry.make()
  const next = AtomRegistry.make()
  seed(owner, { preferences: { theme: "dark" } })

  const taken = [take(next, "preferences"), take(owner, "preferences"), take(owner, "preferences")]

  assert.deepStrictEqual(taken, [undefined, { theme: "dark" }, undefined])
  owner.dispose()
  next.dispose()
})

it("keeps the previous workspace through throttling and hides it when access is refused", () => {
  const previous = AsyncResult.success("account")
  const refresh = (error: RateLimited | Forbidden) =>
    duringRefresh(AsyncResult.failure(Cause.fail(error), { previousSuccess: Option.some(previous) }))

  assert.strictEqual(refresh(new RateLimited({ retryAfter: 1 })), previous)
  assert.isTrue(AsyncResult.isFailure(refresh(new Forbidden({ reason: "missingScope" }))))
})
