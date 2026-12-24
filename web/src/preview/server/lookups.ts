/**
 * Reads the mock API's handlers share: an account by id (or `NotFound`, as the server answers another user's), a page
 * of a list, an account's audience by hour, what each account has captured, its originals around a time, and the
 * pillars in its brief.
 * @stability unstable
 * @since 0.0.1
 */
import { NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, SuggestionId } from "@envoyos/tide-domain/Ids"
import { briefOf } from "@envoyos/tide-domain/memory/Memory"
import type { ActivitySlot } from "@envoyos/tide-domain/results/BestTimes"
import { isOriginal } from "@envoyos/tide-domain/suggestions/Kinds"
import * as Effect from "effect/Effect"

import { activityAt } from "../world/audience.ts"
import type { PostRecord } from "../world/posts.ts"
import type { AccountRecord, World } from "../world/World.ts"

/**
 * Finds the account `id` in the world, or fails with `NotFound` when the person has none by that id, as the server
 * answers for another user's.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const requireAccount = (world: World, id: AccountId): Effect.Effect<AccountRecord, NotFound> => {
  const record = world.accounts.find((each) => each.account.id === id)

  return record === undefined ? Effect.fail(new NotFound({ resource: "account", id })) : Effect.succeed(record)
}

/**
 * Takes one page of `items`. The page token is the offset of the page's first item, a token that isn't a number reads
 * as the first page, and a page holds 50 items unless the query says otherwise.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const pageOf = <A>(
  items: ReadonlyArray<A>,
  query: { readonly pageSize?: number; readonly pageToken?: string }
): { readonly items: ReadonlyArray<A>; readonly nextPageToken: string | null } => {
  const size = query.pageSize ?? 50
  const from = Number(query.pageToken ?? 0) || 0

  return {
    items: items.slice(from, from + size),
    nextPageToken: from + size < items.length ? String(from + size) : null
  }
}

/**
 * Builds an account's audience for each hour of the week (`activityAt`). Empty until its analytics were captured.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const heatmapOf = (record: AccountRecord): ReadonlyArray<ActivitySlot> => {
  if (record.analyticsAt === null) return []

  return Array.from({ length: 7 * 24 }, (_, index) => {
    const weekday = Math.floor(index / 24)
    const hour = index % 24

    return { weekday, hour, activity: activityAt(record.cast.n, weekday, hour) }
  })
}

/**
 * Lists every post captured for `account`, newest first.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const capturedFor = (world: World, account: AccountId): ReadonlyArray<PostRecord> =>
  [...world.posts.values()]
    .filter((record) => record.seenBy.includes(account))
    .sort((a, b) => b.card.post.createdAt.epochMilliseconds - a.card.post.createdAt.epochMilliseconds)

/**
 * Lists `account`'s own posts, newest first.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const ownPosts = (world: World, account: AccountId): ReadonlyArray<PostRecord> =>
  capturedFor(world, account).filter((record) => record.own === account)

const DAY = 86_400_000

/**
 * Lists the times, in Unix milliseconds, of an account's other originals within a day of `at`, scheduled or posted:
 * what the posting limits weigh. `except` leaves out the suggestion being checked.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const originalsAround = (world: World, account: AccountId, at: number, except?: SuggestionId) => [
  ...world.suggestions.flatMap(({ suggestion }) =>
    suggestion.accountId === account && suggestion.id !== except && suggestion.status === "scheduled" &&
      isOriginal(suggestion.kind) && suggestion.scheduledAt !== null &&
      Math.abs(suggestion.scheduledAt.epochMilliseconds - at) <= DAY
      ? [suggestion.scheduledAt.epochMilliseconds]
      : []
  ),
  ...ownPosts(world, account).flatMap(({ card }) =>
    card.post.replyTo === null && Math.abs(card.post.createdAt.epochMilliseconds - at) <= DAY
      ? [card.post.createdAt.epochMilliseconds]
      : []
  )
]

/**
 * Reads the pillars in `account`'s brief from the world's active memory.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const pillarsOf = (world: World, account: AccountId): ReadonlyArray<string> =>
  briefOf(
    world.memory.map(({ entry }) => entry).filter((entry) => entry.status === "active" && entry.accountId === account)
  ).pillars
