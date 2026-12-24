/**
 * The route to return to after signing in, kept in session storage for the owner who left it.
 * @stability unstable
 * @since 0.0.1
 */
import { Effect } from "effect"

const key = "tide.returnRoute"
let owner: string | undefined

/**
 * Remembers the current route for the signed-in owner, so signing in again returns to it. Does nothing before an owner
 * is known or without session storage.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export const rememberRoute = () => {
  if (!owner) return

  // Without session storage the next sign-in opens on Home, as a fresh tab would.
  try {
    sessionStorage.setItem(key, JSON.stringify({ owner, href: location.href }))
  } catch {
    return
  }
}

/**
 * Sets the owner to `scope` and, once, returns them to the route they left when the app opens on the bare root. A route
 * saved by another owner or for another origin is dropped, and storage failures are ignored.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export function restoreRoute(scope?: string) {
  owner = scope

  return Effect.option(Effect.try(() => {
    const saved = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)

    if (!scope || !saved || location.pathname !== "/" || location.search || location.hash) return

    const value = JSON.parse(saved)
    if (value.owner !== scope || typeof value.href !== "string") return

    const route = new URL(value.href)
    if (route.origin === location.origin) history.replaceState(null, "", route.href)
  }))
}
