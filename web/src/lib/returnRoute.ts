import { Effect } from "effect"

const key = "tide.returnRoute"
let owner: string | undefined

export const rememberRoute = () => {
  if (!owner) return

  // Without session storage the next sign-in opens on Home, as a fresh tab would.
  try {
    sessionStorage.setItem(key, JSON.stringify({ owner, href: location.href }))
  } catch {
    return
  }
}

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
