import type { InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId, XPostId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { cursorOf, DEFAULT_PAGE_SIZE } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { PostCards } from "../posts/PostCards.ts"

/**
 * A read of one account's activity: from `since`, a page at a time.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ActivityQuery {
  readonly account: AccountId
  readonly since?: DateTime.Utc | undefined
  readonly pageSize?: number | undefined
  readonly pageToken?: string | undefined
}

/**
 * Why a read of activity is refused: another user's account, or a page token tide didn't give.
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export type ActivityFailure = NotFound | InvalidRequest

/**
 * The epoch milliseconds of a time an `execute`d query returned.
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const millis = (at: unknown) => DateTime.makeUnsafe(at as Date | string).epochMilliseconds

/**
 * What every read of activity begins with: its account checked and its page, then the cards of its posts.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const activityReads = Effect.gen(function*() {
  const accounts = yield* Accounts
  const cards = yield* PostCards

  // The account (`NotFound` when it isn't the user's), the cursor and the page size of a read.
  const start = Effect.fnUntraced(function*(userId: UserId, query: ActivityQuery) {
    yield* accounts.get(userId, query.account)
    return {
      owner: userId,
      account: query.account,
      cursor: yield* cursorOf(query.pageToken),
      size: query.pageSize ?? DEFAULT_PAGE_SIZE
    }
  })

  const cardsOf = (userId: UserId, ids: ReadonlyArray<XPostId | null>) =>
    cards.cards(userId, ids.flatMap((id) => id === null ? [] : [id]))

  return { start, cardsOf } as const
})
