/**
 * Apply the authenticated installation's display name before loading product routes.
 * @stability unstable
 * @since 0.0.1
 */
import { installation } from "@envoyos/react/Branding"
import { BrowserSession } from "@envoyos/sdk/Installation"
import { Effect, Schema } from "effect"
import { FetchHttpClient, HttpClient } from "effect/http"

const configured = installation?.apps.tide
export let brand: Partial<NonNullable<typeof configured>> | undefined = configured
export let appName = brand?.name === "Tide" ? "tide" : brand?.name ?? "tide"

export const readIdentity = Effect.gen(function*() {
  const response = yield* HttpClient.get(location.origin + "/auth/session")

  if (response.status === 403) return "guest"
  if (response.status === 401) return "signedOut"
  if (response.status !== 200) return "unavailable"

  const session = yield* Schema.decodeUnknownEffect(BrowserSession)(yield* response.json)
  if (session.actor.kind !== "owner") return "guest"

  appName = session.name === "Tide" ? "tide" : session.name

  if (session.icon) {
    brand = { ...configured, name: session.name, icon: session.icon }
    document.querySelector("link[rel=\"icon\"]")?.setAttribute("href", session.icon)
  }

  return session
}).pipe(
  Effect.provideService(FetchHttpClient.RequestInit, { credentials: "same-origin", redirect: "error" }),
  Effect.provide(FetchHttpClient.layer)
)
