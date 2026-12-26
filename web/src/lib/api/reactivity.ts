/**
 * The reactivity keys, the only ones there are: a query names the keys it reads again on, a write the keys it
 * invalidates, and a live event the keys its change invalidates (`keysOfChange`). `reactivityKeys` and
 * `Reactivity.invalidate` take only the keys declared here, so a renamed or mistyped key fails typecheck instead of
 * silently leaving a screen stale. A new key is a constant below and an entry in `reactivityKeys`.
 * @stability unstable
 * @since 0.0.1
 */
import type { LiveChange } from "@envoyos/tide-domain/events/LiveEvent"

/**
 * The signed-in user refetches when this key is invalidated: signing in, and any request answered 401.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const sessionReactivityKey = "session" as const

/**
 * Queries tagged with this key refetch after the live stream reconnects, so missed events never leave stale data.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const liveReactivityKey = "live" as const

/**
 * The user's storage: what media takes.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const storageReactivityKey = "storage" as const

/**
 * Devices: their list, made, renamed and revoked.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const devicesReactivityKey = "devices" as const

/**
 * Passkeys, sessions and the security log, which every change to them writes.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const securityReactivityKey = "security" as const

/**
 * The linked Telegram chat.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const telegramReactivityKey = "telegram" as const

/**
 * The accounts and their overviews (followers, last capture).
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const accountsReactivityKey = "accounts" as const

/**
 * The user's settings.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const settingsReactivityKey = "settings" as const

/**
 * The user's display preferences.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const preferencesReactivityKey = "preferences" as const

/**
 * Suggestions, in any list or detail.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const suggestionsReactivityKey = "suggestions" as const

/**
 * Experiments: their list and each one's detail.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const experimentsReactivityKey = "experiments" as const

/**
 * Week plans: scheduled and posted posts.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const planReactivityKey = "plan" as const

/**
 * Memory: its entries and their history.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const memoryReactivityKey = "memory" as const

/**
 * The agent's cycles.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const cyclesReactivityKey = "cycles" as const

/**
 * The server's models: their status and spend, which every Ask turn adds to.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const modelsReactivityKey = "models" as const

/**
 * Conversations: the list of past asks, which every turn renames or moves up.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const askReactivityKey = "ask" as const

/**
 * Who waits for an answer, and their stats: People's waiting list and Home's slot, the lists and a person's page.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const peopleReactivityKey = "people" as const

/**
 * Own posts' tags: a post's story and What works by tag.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const postTagsReactivityKey = "postTags" as const

/**
 * The posts captures add: the Library's searches, a post and its thread.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const libraryReactivityKey = "library" as const

/**
 * A draft's approved copies and the links to them.
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const reviewsReactivityKey = "reviews" as const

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
  libraryReactivityKey,
  reviewsReactivityKey
] as const

/**
 * A declared reactivity key: the only keys `reactivityKeys` and `Reactivity.invalidate` accept.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type ReactivityKey = typeof reactivityKeys[number]

declare module "effect/reactivity/Reactivity" {
  interface Keys extends Record<ReactivityKey, never> {}
}

/**
 * Lists the keys a live change makes the screens read again.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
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
