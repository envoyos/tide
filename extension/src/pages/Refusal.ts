/**
 * What Tide answered a pairing code, in words for the person.
 * @stability unstable
 * @since 0.0.1
 */
import type { PairOutcome } from "../protocol/Status.ts"

/**
 * What to tell the person, and how badly it went.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Refusal {
  readonly tone: "danger" | "warning"
  readonly message: string
}

/**
 * Why pairing came to `outcome`, with what to do next; `null` once paired.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const refusalOf = (outcome: PairOutcome["outcome"] | "notAllowed"): Refusal | null => {
  switch (outcome) {
    case "paired":
      return null
    case "notAllowed":
      return {
        tone: "warning",
        message: "Your browser has to let the extension reach tide. Try again and choose Allow."
      }
    case "outdated":
      return {
        tone: "warning",
        message: "This extension is older than your tide. Update it, then try again with a new code."
      }
    case "unknownCode":
      return {
        tone: "danger",
        message: "That code was used or is past its 10 minutes. Get a new one in tide."
      }
    case "deviceLimit":
      return { tone: "danger", message: "tide is at its limit of devices. Remove one in Settings, Devices." }
    case "tooManyTries":
      return { tone: "warning", message: "Too many codes tried from here. Try again in an hour." }
    case "unreachable":
      return { tone: "warning", message: "Can't reach tide at this address. Check it opens in this browser." }
  }
}
