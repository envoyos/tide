// The reactivity keys, the only ones there are: a query names the keys it reads again on, a write the keys it
// invalidates, and a live event the keys its change invalidates (`keysOfChange`). `reactivityKeys` and
// `Reactivity.invalidate` take only the keys declared here, so a renamed or mistyped key fails typecheck instead of
// silently leaving a screen stale. A new key is a constant below and an entry in `reactivityKeys`.
import type { LiveChange } from "@envoyos/tide-domain/events/LiveEvent"

/** The signed-in user refetches when this key is invalidated: signing in, and any request answered 401. */
export const sessionReactivityKey = "session" as const

/** Queries tagged with this key refetch after the live stream reconnects, so missed events never leave stale data. */
export const liveReactivityKey = "live" as const

/** The user's storage: what media takes. */
export const storageReactivityKey = "storage" as const

/** Devices: their list, made, renamed and revoked. */
export const devicesReactivityKey = "devices" as const

/** Passkeys, sessions and the security log, which every change to them writes. */
export const securityReactivityKey = "security" as const

/** The linked Telegram chat. */
export const telegramReactivityKey = "telegram" as const

/** The accounts and their overviews (followers, last capture). */
export const accountsReactivityKey = "accounts" as const

/** The user's settings. */
export const settingsReactivityKey = "settings" as const

/** The user's display preferences. */
export const preferencesReactivityKey = "preferences" as const

/** Suggestions, in any list or detail. */
export const suggestionsReactivityKey = "suggestions" as const

/** Experiments: their list and each one's detail. */
export const experimentsReactivityKey = "experiments" as const

/** Week plans: scheduled and posted posts. */
export const planReactivityKey = "plan" as const

/** Memory: its entries and their history. */
export const memoryReactivityKey = "memory" as const

/** The agent's cycles. */
export const cyclesReactivityKey = "cycles" as const

/** The server's models: their status and spend, which every Ask turn adds to. */
export const modelsReactivityKey = "models" as const

/** Conversations: the list of past asks, which every turn renames or moves up. */
export const askReactivityKey = "ask" as const

/** Who waits for an answer, and their stats: People's waiting list and Home's slot, the lists and a person's page. */
export const peopleReactivityKey = "people" as const

/** Own posts' tags: a post's story and What works by tag. */
export const postTagsReactivityKey = "postTags" as const

/** The posts captures add: the Library's searches, a post and its thread. */
export const libraryReactivityKey = "library" as const

const reactivityKeys = [
  sessionReactivityKey,
  liveReactivityKey,
  storageReactivityKey,
  devicesReactivityKey,
  securityReactivityKey,
  telegramReactivityKey,
  accountsReactivityKey,
  settingsReactivityKey,
  preferencesReactivityKey,
  suggestionsReactivityKey,
  experimentsReactivityKey,
  planReactivityKey,
  memoryReactivityKey,
  cyclesReactivityKey,
  modelsReactivityKey,
  askReactivityKey,
  peopleReactivityKey,
  postTagsReactivityKey,
  libraryReactivityKey
] as const

export type ReactivityKey = typeof reactivityKeys[number]

declare module "effect/reactivity/Reactivity" {
  interface Keys extends Record<ReactivityKey, never> {}
}

/** What each live change makes the screens read again. */
export const keysOfChange = (change: LiveChange): ReadonlyArray<ReactivityKey> => {
  switch (change) {
    case "device.paired":
      return [devicesReactivityKey]
    case "memory.changed":
      return [memoryReactivityKey]
    // A cycle writes suggestions, so they read the cycles again too: Home's header shows the last one.
    case "suggestion.created":
    case "suggestion.changed":
    case "reminder.sent":
      return [suggestionsReactivityKey, planReactivityKey, cyclesReactivityKey]
    case "suggestion.posted":
      return [suggestionsReactivityKey, planReactivityKey, accountsReactivityKey]
    // People read again only when who stands where or waits changed, not on every page the extension parses.
    case "capture.parsed":
      return [accountsReactivityKey, suggestionsReactivityKey, planReactivityKey, libraryReactivityKey]
    case "waiting.changed":
    case "people.changed":
      return [peopleReactivityKey]
    // A window comes with its suggestion: Home's windows and list both read again.
    case "window.opened":
      return [suggestionsReactivityKey]
  }
}
