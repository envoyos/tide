import { assert, describe, it } from "@effect/vitest"
import { SignedIn } from "@envoyos/tide-domain/api/AuthApi"
import { ClientOutdated, Forbidden, RateLimited, Unauthenticated } from "@envoyos/tide-domain/Errors"
import { UserId } from "@envoyos/tide-domain/Ids"
import { User } from "@envoyos/tide-domain/users/User"
import { Cause, DateTime, Option } from "effect"
import { AsyncResult } from "effect/reactivity"

import { sessionView } from "../../../../../src/features/shell/model/sessionView.ts"

const signedIn = new SignedIn({
  user: new User({
    id: UserId.make("user_01m9d3xr80f8dr5gymwqvafe69"),
    name: "Maya Okafor",
    createdAt: DateTime.makeUnsafe(Date.UTC(2026, 8, 29))
  }),
  scopes: ["read"],
  via: "session"
})

const failed = (error: { readonly _tag: string }, shown: boolean) =>
  AsyncResult.failure<SignedIn, { readonly _tag: string }>(Cause.fail(error), {
    previousSuccess: shown ? Option.some(AsyncResult.success(signedIn)) : Option.none()
  })

describe("sessionView", () => {
  it.each(
    [
      ["before the first answer", AsyncResult.initial(), "loading"],
      ["a session never shown here", failed(new Unauthenticated(), false), "signIn"],
      ["a session shown on this page that ended", failed(new Unauthenticated(), true), "signedOut"],
      ["a session refused", failed(new Forbidden({ reason: "missingScope" }), false), "signedOut"],
      ["a build older than the server's contract", failed(new ClientOutdated({ serverVersion: 99 }), true), "outdated"],
      ["any other failure", failed(new RateLimited({ retryAfter: 1 }), true), "unreachable"]
    ] as const
  )("%s: %s", (_, result, expected) => {
    assert.strictEqual(sessionView(result)._tag, expected)
  })

  it("a session: the user signed in", () => {
    assert.deepStrictEqual(sessionView(AsyncResult.success(signedIn)), { _tag: "signedIn", signedIn })
  })
})
