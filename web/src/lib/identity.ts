/**
 * Who opened the app, and the installation's branding for Tide.
 * @stability unstable
 * @since 0.0.1
 */
import { installation } from "@envoyos/react/Branding"
import { bootstrap } from "@envoyos/sdk/Bootstrap"
import { bootstrapSchema } from "@envoyos/sdk/Session"
import { Launch } from "@envoyos/tide-domain/Launch"
import { Effect, Schema } from "effect"
import { FetchHttpClient } from "effect/http"

const configured = installation?.apps.tide

/**
 * The installation's branding for Tide. Reading the identity replaces its icon with the launch summary's.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export let brand: Partial<NonNullable<typeof configured>> | undefined = configured

/**
 * The app's name as the screens show it, `tide` for Tide itself. Reading the identity sets it from the launch summary.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export let appName = brand?.name === "Tide" ? "tide" : brand?.name ?? "tide"

/**
 * Reads who opened the app from the bootstrap `url`, reusing `pending` when given. Succeeds with `guest`, `signedOut`,
 * `outdated` or `unavailable` when the app can't open, or the owner's session with its launch summary. The summary
 * updates `appName`, `brand` and the favicon; a summary that doesn't decode fails.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const readIdentity = Effect.fn("Tide.readIdentity")(function*(url: string, pending?: Promise<Response | null>) {
  // A failed early request yields null, so bootstrap fetches the URL itself.
  const early = pending && Effect.promise(() => pending.catch(() => null))
  const result = yield* Effect.result(
    bootstrap(bootstrapSchema(Schema.Json), url, early).pipe(Effect.provide(FetchHttpClient.layer))
  )

  if (result._tag === "Failure") {
    switch (result.failure._tag) {
      case "Forbidden":
        return "guest"
      case "Unauthorized":
        return "signedOut"
      case "StaleRelease":
        return "outdated"
      default:
        return "unavailable"
    }
  }

  const session = result.success

  if (session.actor.kind !== "owner") return "guest"

  const summary = yield* Schema.decodeUnknownEffect(Launch)(session.summary)
  appName = summary.name === "Tide" ? "tide" : summary.name

  if (summary.icon) {
    brand = { ...configured, name: summary.name, icon: summary.icon }
    document.querySelector("link[rel=\"icon\"]")?.setAttribute("href", summary.icon)
  }

  return { ...session, summary }
})
