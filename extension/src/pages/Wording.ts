// How the popup and options pages say times and where the extension stands.
import { defaultFormatSettings, makeFormat } from "@envoyos/tide-ui/format"
import type { Status } from "../protocol/Status.ts"

// The extension has no owner settings, so it writes in the browser's locale on the default 24-hour clock.
const format = makeFormat(defaultFormatSettings)

/** `at` relative to `now`, as people say it: "just now", "2 minutes ago", "in 5 minutes", "1 day ago". */
export const whenOf = (at: number, now: number): string =>
  Math.abs(at - now) < 45_000 ? "just now" : format.ago(at, now)

/** The badge tones a state is shown in (`@envoyos/tide-ui/badge`). */
export type StateTone = "live" | "paused" | "neutral" | "danger" | "info"

/** Where the extension stands, in a word or two for the badge and, when there is more to say, a sentence. */
export interface StateWords {
  readonly tone: StateTone
  readonly label: string
  readonly detail: string | null
}

/** When the next upload is tried, as a sentence: "Trying again in 14 minutes." */
export const retryWords = (retryAt: number | null, now: number): string =>
  retryAt === null || retryAt - now < 45_000 ? "Trying again now." : `Trying again ${whenOf(retryAt, now)}.`

/** How `status` reads at `now`: paused and offline first, since they hold whatever the connection is. */
export const stateOf = (
  status: Pick<Status, "paused" | "offline" | "connection" | "lastError" | "retryAt">,
  now: number
): StateWords => {
  if (status.paused) return { tone: "paused", label: "Paused", detail: "Nothing is captured while paused." }
  if (status.offline) return { tone: "info", label: "Offline", detail: "Nothing is sent. Captures stay here." }
  switch (status.connection) {
    case "none":
      return { tone: "neutral", label: "Not connected", detail: "Pair with a code from tide's Settings, Devices." }
    case "checking":
      return { tone: "info", label: "Checking", detail: null }
    case "rejected":
      return {
        tone: "danger",
        label: "Pair again",
        detail: status.lastError?.message ?? "tide refused this device. Pair it again with a new code."
      }
    case "storageFull":
      return {
        tone: "paused",
        label: "Storage full",
        detail: status.lastError?.message ?? "Free space in Tide and try uploading again."
      }
    case "rateLimited":
      return {
        tone: "paused",
        label: "Too many uploads",
        detail: `tide is taking fewer uploads for now. ${retryWords(status.retryAt, now)}`
      }
    case "failing":
      return {
        tone: "paused",
        label: "Upload failed",
        detail: `${status.lastError?.message ?? "Tide couldn't take an upload."} ${retryWords(status.retryAt, now)}`
      }
    case "unreachable":
      return { tone: "paused", label: "Can't reach tide", detail: retryWords(status.retryAt, now) }
    case "connected":
      return { tone: "live", label: "Live", detail: status.lastError?.message ?? null }
  }
}

/** Unrecognized operations remain in Settings. Only parser failures indicate unread data. */
export const driftOf = (counts: { readonly failures: number; readonly unknown: number }): string | null => {
  if (counts.failures === 0) return null

  return `tide couldn't read ${format.number(counts.failures)} ${
    counts.failures === 1 ? "item" : "items"
  } today. See Settings, Extension for details.`
}
