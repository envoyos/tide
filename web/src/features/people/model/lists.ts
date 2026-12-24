/**
 * The people screen's lists and search as they live in the URL, and how each list is named.
 * @stability unstable
 * @since 0.0.1
 */
import { AccountId } from "@envoyos/tide-domain/Ids"
import { SmartListName } from "@envoyos/tide-domain/people/Person"
import type { SmartList } from "@envoyos/tide-domain/people/SmartLists"
import * as Schema from "effect/Schema"

/**
 * Each smart list's tab label, in display order.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const LISTS: ReadonlyArray<readonly [SmartList, string]> = [
  ["innerCircle", "Inner circle"],
  ["mutuals", "Mutuals"],
  ["engagesUnanswered", "One-way engagement"],
  ["readNotEngaged", "Often read"],
  ["goingCold", "Reconnect"],
  ["newFollowers", "New followers"],
  ["notableFollowers", "Notable followers"],
  ["rising", "Rising"],
  ["unfollowed", "Unfollowed"]
]

/**
 * People's tabs: who waits for an answer, then the smart lists.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type PeopleTab = "waiting" | SmartList

/**
 * Every tab with its label. People waiting for an answer come first.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const TABS: ReadonlyArray<readonly [PeopleTab, string]> = [
  ["waiting", "Needs a reply"],
  ...LISTS
]

/**
 * Orders and filters for the reply queue. The first is the default.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const QUEUE = ["Oldest first", "Newest first", "With drafts", "Without drafts"] as const

/**
 * Schema for the screen's search params, each left out when it is the default (Waiting, no words).
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const PeopleSearch = Schema.Struct({
  account: Schema.optionalKey(AccountId),
  list: Schema.optionalKey(Schema.Union([Schema.Literal("waiting"), SmartListName])),
  order: Schema.optionalKey(Schema.Literals(QUEUE)),
  q: Schema.optionalKey(Schema.String)
})

/**
 * The screen's search params, decoded.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type PeopleSearch = typeof PeopleSearch.Type

/**
 * Applies `change` to `search`, leaving out what is unset, blank or the default. The words are trimmed and cut to 100
 * characters.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const withSearch = (
  search: PeopleSearch,
  change: { readonly [K in keyof PeopleSearch]?: PeopleSearch[K] | undefined }
): PeopleSearch => {
  const next = { ...search, ...change }
  const q = next.q?.trim().slice(0, 100)
  return {
    ...(next.order === undefined || next.order === "Oldest first" ? {} : { order: next.order }),
    ...(next.account === undefined ? {} : { account: next.account }),
    ...(next.list === undefined || next.list === "waiting" ? {} : { list: next.list }),
    ...(q === undefined || q === "" ? {} : { q })
  }
}

/**
 * Tabs grouped under the navigation's headings: Follow up, Relationships and Audience.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const GROUPS = [
  ["Follow up", ["waiting", "engagesUnanswered", "goingCold"]],
  ["Relationships", ["innerCircle", "mutuals", "readNotEngaged"]],
  ["Audience", ["newFollowers", "notableFollowers", "rising", "unfollowed"]]
] as const

/**
 * Line under each tab's heading that says who is on it.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const REASONS: Record<PeopleTab, string> = {
  waiting: "Replies, quotes and mentions from the last seven days that you haven’t answered.",
  engagesUnanswered: "They interacted with you at least twice in 21 days. You haven’t interacted back.",
  goingCold: "You had at least three interactions in the previous month and none in the last 21 days.",
  innerCircle: "Mutuals with at least five interactions in the last 21 days.",
  mutuals: "You follow each other.",
  readNotEngaged: "You read at least five of their posts in 21 days without interacting.",
  newFollowers: "People who started following you in the last seven days.",
  notableFollowers: "Followers with 5,000+ followers, or 1,000+ if they post about your topics.",
  rising: "Their audience grew by at least 10% and 100 followers in the last 30 days.",
  unfollowed: "People who stopped following you in the last 30 days."
}

type Waiting = { readonly waitingSince: { readonly epochMilliseconds: number }; readonly suggestionId: string | null }

/**
 * Filters waiting people by `order` (with or without drafts) and sorts them by how long they have waited, oldest first
 * unless `order` is Newest first. Gives a new array.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export function replyQueue<A extends Waiting>(people: ReadonlyArray<A>, order: typeof QUEUE[number]) {
  return people.filter((person) =>
    order === "With drafts"
      ? person.suggestionId !== null
      : order === "Without drafts"
      ? person.suggestionId === null
      : true
  )
    .sort((a, b) =>
      (a.waitingSince.epochMilliseconds - b.waitingSince.epochMilliseconds) * (order === "Newest first" ? -1 : 1)
    )
}
