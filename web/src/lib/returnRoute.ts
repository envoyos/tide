/**
 * The route to return to after signing in, kept in session storage for the owner who left it.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"

const key = "tide.returnRoute"
const Saved = Schema.fromJsonString(Schema.Struct({ owner: Schema.String, href: Schema.String }))

/**
 * Remembers the current route for `owner`, so signing in again returns to it.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export const rememberRoute = (owner: string): void => {
  // Without session storage the next sign-in opens on Home, as a fresh tab would.
  try {
    sessionStorage.setItem(key, Schema.encodeSync(Saved)({ owner, href: location.href }))
  } catch {
    return
  }
}

/**
 * Returns `owner`, once, to the route they left when the app opens on the bare root. A route saved by another owner or
 * for another origin is dropped, and so is one nobody signed in can return to. Storage failures are ignored.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export const restoreRoute = (owner?: string) =>
  Effect.option(Effect.try(() => {
    const stored = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)

    if (owner === undefined || stored === null || location.pathname !== "/" || location.search || location.hash) return

    const saved = Schema.decodeUnknownOption(Saved)(stored)
    if (Option.isNone(saved) || saved.value.owner !== owner) return

    const route = new URL(saved.value.href)
    if (route.origin === location.origin) history.replaceState(null, "", route.href)
  }))
