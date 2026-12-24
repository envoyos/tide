/**
 * What the signed-in frame shows, from the answer to "who is signed in".
 * @stability unstable
 * @since 0.0.1
 */
import type { SignedIn } from "@envoyos/tide-domain/api/AuthApi"
import * as Cause from "effect/Cause"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"

/**
 * Frame state for the session query. `loading` before the first answer; `signedIn` with the user; `signIn` for a
 * visitor never signed in here; `signedOut` when a session shown on this page ended (expired, or signed out elsewhere);
 * `outdated` when this build is older than the server's contract; `unreachable` otherwise.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type SessionView =
  | { readonly _tag: "loading" }
  | { readonly _tag: "signedIn"; readonly signedIn: SignedIn }
  | { readonly _tag: "signIn" }
  | { readonly _tag: "signedOut" }
  | { readonly _tag: "outdated" }
  | { readonly _tag: "unreachable" }

/**
 * Reads the frame's view of `result`, the session query's latest answer. `Unauthenticated` gives `signedOut` once a
 * session was shown and `signIn` before; `Forbidden` gives `signedOut`.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const sessionView = (result: AsyncResult.AsyncResult<SignedIn, { readonly _tag: string }>): SessionView => {
  if (AsyncResult.isInitial(result)) return { _tag: "loading" }
  if (AsyncResult.isSuccess(result)) return { _tag: "signedIn", signedIn: result.value }

  const error = Option.getOrUndefined(Cause.findErrorOption(result.cause))
  const shown = Option.isSome(result.previousSuccess)

  if (error?._tag === "Unauthenticated") return shown ? { _tag: "signedOut" } : { _tag: "signIn" }
  if (error?._tag === "ClientOutdated") return { _tag: "outdated" }
  if (error?._tag === "Forbidden") return { _tag: "signedOut" }

  return { _tag: "unreachable" }
}
