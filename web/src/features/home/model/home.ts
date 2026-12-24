/**
 * What Home lists: the suggestions that wait on the owner, the tabs over them, and the order they come in.
 * @stability unstable
 * @since 0.0.1
 */
import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"
import { awaitsReview } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import * as Schema from "effect/Schema"

/**
 * Home's tabs: everything waiting, then by kind, then what was kept for later.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const HomeTab = Schema.Literals(["all", "replies", "posts", "threads", "long", "kept"])

/**
 * One of Home's tabs.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type HomeTab = typeof HomeTab.Type

/**
 * Home's tabs in order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const HOME_TABS: ReadonlyArray<readonly [HomeTab, string]> = [
  ["all", "All"],
  ["replies", "Replies"],
  ["posts", "Posts"],
  ["threads", "Threads"],
  ["long", "Long form"],
  ["kept", "Kept"]
]

/**
 * How Home orders its list: by priority (then the soonest to expire), the newest first, or the oldest first.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const HomeOrder = Schema.Literals(["priority", "newest", "oldest"])

/**
 * One of Home's list orders.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type HomeOrder = typeof HomeOrder.Type

/**
 * Home's orders in the menu, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const HOME_ORDERS: ReadonlyArray<readonly [HomeOrder, string]> = [
  ["priority", "Priority"],
  ["newest", "Newest first"],
  ["oldest", "Oldest first"]
]

type Listed = Pick<Suggestion, "kind" | "status" | "match">

/**
 * The kind tab a kind falls under.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const tabOf = (kind: SuggestionKind): Exclude<HomeTab, "all" | "kept"> => {
  switch (kind) {
    case "reply":
    case "mentionReply":
      return "replies"
    case "post":
    case "quote":
      return "posts"
    case "thread":
      return "threads"
    case "article":
    case "videoIdea":
    case "visual":
      return "long"
  }
}

/**
 * Whether tide is waiting for the owner to say which post a suggestion became: "Is this the post?" asks instead.
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export const isUnsure = (suggestion: Pick<Suggestion, "match">): boolean => suggestion.match?.confidence === "unsure"

/** Whether a suggestion is in `tab`: those awaiting review for All and each kind, every kept one for Kept. */
const isIn = (suggestion: Listed, tab: HomeTab): boolean => {
  if (tab === "kept") return suggestion.status === "kept" && !isUnsure(suggestion)

  return awaitsReview(suggestion) && (tab === "all" || tabOf(suggestion.kind) === tab)
}

/**
 * Whether a suggestion is still worth posting at `now`.
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export const isLive = (suggestion: Pick<Suggestion, "expiresAt">, now: number): boolean =>
  suggestion.expiresAt.epochMilliseconds > now

/**
 * The open suggestions a tab shows, in the order given.
 * @stability unstable
 * @category filtering
 * @since 0.0.1
 */
export const inTab = <A extends Listed>(suggestions: ReadonlyArray<A>, tab: HomeTab): ReadonlyArray<A> =>
  suggestions.filter((suggestion) => isIn(suggestion, tab))

/**
 * How many of the open suggestions each tab holds.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const countsByTab = (suggestions: ReadonlyArray<Listed>): Readonly<Record<HomeTab, number>> => {
  const counts = { all: 0, replies: 0, posts: 0, threads: 0, long: 0, kept: 0 }
  for (const tab of HOME_TABS) counts[tab[0]] = inTab(suggestions, tab[0]).length

  return counts
}

const RANK: Readonly<Record<Suggestion["priority"], number>> = { now: 0, today: 1, week: 2 }

type Ordered = Pick<Suggestion, "priority" | "createdAt" | "expiresAt">

const created = (suggestion: Ordered) => suggestion.createdAt.epochMilliseconds

/**
 * `suggestions` in `order`. Priority puts now before today before week, then the soonest to expire, then the newest;
 * newest and oldest first go by when each was suggested.
 * @stability unstable
 * @category transforming
 * @since 0.0.1
 */
export const inOrder = <A extends Ordered>(suggestions: ReadonlyArray<A>, order: HomeOrder): ReadonlyArray<A> =>
  suggestions.toSorted((a, b) => {
    if (order === "oldest") return created(a) - created(b)

    if (order === "priority") {
      const rank = RANK[a.priority] - RANK[b.priority]
      if (rank !== 0) return rank

      const expiry = a.expiresAt.epochMilliseconds - b.expiresAt.epochMilliseconds
      if (expiry !== 0) return expiry
    }

    return created(b) - created(a)
  })
