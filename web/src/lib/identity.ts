import { installation } from "@envoyos/react/Branding"
import { bootstrap } from "@envoyos/sdk/Client"
import { bootstrapSchema } from "@envoyos/sdk/Session"
import { Launch } from "@envoyos/tide-domain/Launch"
import { Effect, Schema } from "effect"

const configured = installation?.apps.tide
export let brand: Partial<NonNullable<typeof configured>> | undefined = configured
export let appName = brand?.name === "Tide" ? "tide" : brand?.name ?? "tide"

export const readIdentity = Effect.fn("Tide.readIdentity")(function*(url: string, pending?: Promise<Response | null>) {
  const result = yield* Effect.result(bootstrap(bootstrapSchema(Schema.Json), url, pending))
  if (result._tag === "Failure") {
    switch (result.failure._tag) {
      case "Forbidden":
        return "guest"
      case "Unauthorized":
        return "signedOut"
      case "StaleRelease":
        return "outdated"
      case "Unavailable":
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
