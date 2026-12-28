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

/**
 * What the person can do about it: `connect` in tide's settings, `upload` again now, or `open` tide. `null` when there
 * is nothing to do but wait, or nothing is wrong.
 */
export type NextStep = "connect" | "upload" | "open" | null

/** Where the extension stands, in a word or two for the badge and, when there is more to say, a sentence. */
export interface StateWords {
  readonly tone: StateTone
  readonly label: string
  readonly detail: string | null
  readonly next: NextStep
}

/** When the next upload is tried, as a sentence: "Trying again in 14 minutes." */
export const retryWords = (retryAt: number | null, now: number): string =>
  retryAt === null || retryAt - now < 45_000 ? "Trying again now." : `Trying again ${whenOf(retryAt, now)}.`

/**
 * How `status` reads at `now`: paused and offline first, since they hold whatever the connection is. `online` is
 * whether this computer has a network at all.
 */
export const stateOf = (
  status: Pick<Status, "paused" | "offline" | "connection" | "lastError" | "retryAt">,
  now: number,
  online = true
): StateWords => {
  if (status.paused) return { tone: "paused", label: "Paused", detail: "Nothing is captured while paused.", next: null }
  if (status.offline) {
    return { tone: "info", label: "Offline", detail: "Nothing is sent. Captures stay here.", next: null }
  }
  switch (status.connection) {
    case "none":
      return {
        tone: "neutral",
        label: "Not connected",
        detail: "In tide, open Settings, Extension and press Connect.",
        next: "connect"
      }
    case "checking":
      return { tone: "info", label: "Checking", detail: null, next: null }
    case "rejected":
      return {
        tone: "danger",
        label: "Connect again",
        detail: status.lastError?.message ?? "tide no longer knows this browser. Connect it again.",
        next: "connect"
      }
    case "storageFull":
      return {
        tone: "paused",
        label: "Storage full",
        detail: status.lastError?.message ?? "tide is out of space. Free some, then upload again.",
        next: "open"
      }
    case "rateLimited":
      return {
        tone: "paused",
        label: "Slowed down",
        detail: `tide is taking fewer uploads for now. ${retryWords(status.retryAt, now)}`,
        next: null
      }
    case "failing":
      return {
        tone: "paused",
        label: "Upload failed",
        detail: `${status.lastError?.message ?? "tide couldn't take an upload."} ${retryWords(status.retryAt, now)}`,
        next: "upload"
      }
    case "unreachable":
      return online
        ? {
          tone: "paused",
          label: "Can't reach tide",
          detail: `Captures stay here. ${retryWords(status.retryAt, now)}`,
          next: "upload"
        }
        : {
          tone: "paused",
          label: "No internet",
          detail: "Captures stay here and upload once you're back online.",
          next: null
        }
    case "connected":
      return { tone: "live", label: "Live", detail: status.lastError?.message ?? null, next: null }
  }
}

/** Unrecognized operations remain in Settings. Only parser failures indicate unread data. */
export const driftOf = (counts: { readonly failures: number; readonly unknown: number }): string | null => {
  if (counts.failures === 0) return null

  return `tide couldn't read ${format.number(counts.failures)} ${
    counts.failures === 1 ? "item" : "items"
  } today. See Settings, Extension for details.`
}
