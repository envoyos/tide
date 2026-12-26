import { InvalidRequest } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId } from "@envoyos/tide-domain/Ids"
import type { Surface } from "@envoyos/tide-domain/x/Surface"
import { and, desc, eq, exists, gte, inArray, lte, type SQL, sql } from "drizzle-orm"
import type * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { before, cursorOf, DEFAULT_PAGE_SIZE, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { actions, clicks, views } from "../activity/tables.ts"
import { people } from "../people/tables.ts"
import { PostCards } from "../posts/PostCards.ts"
import { posts, postStates, sightings } from "../posts/tables.ts"

// A ranked search pages by position: its token holds the offset under this key.
const RANKED = "rank"

/**
 * A search of the library: any of the filters, a page at a time.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface PostSearch {
  readonly q?: string | undefined
  readonly account?: AccountId | undefined
  /** Posts any of these accounts saw or acted on; with `account` as well, both narrow. */
  readonly accounts?: ReadonlyArray<AccountId> | undefined
  readonly author?: string | undefined
  readonly from?: DateTime.Utc | undefined
  readonly to?: DateTime.Utc | undefined
  readonly media?: "photo" | "video" | "gif" | "any" | undefined
  readonly minLikes?: number | undefined
  readonly did?: "read" | "opened" | "liked" | "replied" | "bookmarked" | undefined
  readonly surface?: Surface | undefined
  readonly pageSize?: number | undefined
  readonly pageToken?: string | undefined
}

/**
 * The library's search, ranked by relevance when there are words to match and newest first otherwise; `Library`'s
 * `search`.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const librarySearch = Effect.gen(function*() {
  const db = yield* Database
  const accounts = yield* Accounts
  const cards = yield* PostCards

  return Effect.fn("Library.search")(function*(userId: UserId, query: PostSearch) {
    const named = [...new Set([...(query.account === undefined ? [] : [query.account]), ...(query.accounts ?? [])])]
    yield* Effect.forEach(named, (id) => accounts.get(userId, id), { discard: true })
    const cursor = yield* cursorOf(query.pageToken)
    const size = query.pageSize ?? DEFAULT_PAGE_SIZE
    const account = query.account
    const anyOf = query.accounts
    const words = query.q?.trim() === "" ? undefined : query.q?.trim()
    const onPost = <T extends { userId: unknown; xPostId: unknown }>(table: T) =>
      and(eq(table.userId as never, userId), eq(table.xPostId as never, posts.xPostId))
    const byAccount = <T extends { accountId: unknown }>(table: T) =>
      and(
        account === undefined ? undefined : eq(table.accountId as never, account),
        anyOf === undefined ? undefined : inArray(table.accountId as never, [...anyOf])
      )

    const did: Record<NonNullable<PostSearch["did"]>, () => SQL> = {
      read: () => exists(db.select().from(views).where(and(onPost(views), byAccount(views)))),
      opened: () =>
        exists(db.select().from(clicks).where(and(onPost(clicks), byAccount(clicks), eq(clicks.kind, "openPost")))),
      liked: () =>
        exists(
          db.select().from(postStates).where(
            and(onPost(postStates), byAccount(postStates), eq(postStates.liked, true))
          )
        ),
      bookmarked: () =>
        exists(
          db.select().from(postStates).where(
            and(onPost(postStates), byAccount(postStates), eq(postStates.bookmarked, true))
          )
        ),
      replied: () =>
        exists(db.select().from(actions).where(and(onPost(actions), byAccount(actions), eq(actions.kind, "reply"))))
    }
    const media = query.media === undefined
      ? undefined
      : query.media === "any"
      ? sql`jsonb_array_length(${posts.post}->'media') > 0`
      : sql`exists (select 1 from jsonb_array_elements(${posts.post}->'media') as item where item->>'kind' = ${query.media})`
    const seen = account !== undefined || anyOf !== undefined || query.surface !== undefined
      ? exists(
        db.select().from(sightings).where(and(
          onPost(sightings),
          byAccount(sightings),
          query.surface === undefined ? undefined : eq(sightings.surface, query.surface)
        ))
      )
      : undefined
    const matching = words === undefined
      ? undefined
      : sql`${posts.search} @@ websearch_to_tsquery('english', ${words})`

    const filters = and(
      eq(posts.userId, userId),
      matching,
      query.author === undefined
        ? undefined
        : inArray(
          posts.authorXUserId,
          db.select({ id: people.xUserId }).from(people).where(and(
            eq(people.userId, userId),
            sql`lower(${people.handle}) = lower(${query.author.replace(/^@/, "")})`
          ))
        ),
      query.from === undefined ? undefined : gte(posts.createdAt, query.from),
      query.to === undefined ? undefined : lte(posts.createdAt, query.to),
      media,
      query.minLikes === undefined ? undefined : sql`(${posts.post}->'counts'->>'likes')::int >= ${query.minLikes}`,
      query.did === undefined ? undefined : did[query.did](),
      seen
    )

    if (words !== undefined) {
      if (cursor !== undefined && cursor.key !== RANKED) {
        return yield* new InvalidRequest({ field: "pageToken", problem: "invalid" })
      }
      const offset = cursor?.at ?? 0
      const rank = sql`ts_rank(${posts.search}, websearch_to_tsquery('english', ${words}))`
      const rows = yield* db.select({ id: posts.xPostId }).from(posts).where(filters)
        .orderBy(desc(rank), desc(posts.createdAt), desc(posts.xPostId)).limit(size + 1).offset(offset)
        .pipe(Effect.orDie)
      const found = yield* cards.cards(userId, rows.map((row) => row.id))
      return pageOf(
        rows,
        size,
        () => ({ at: offset + size, key: RANKED }),
        (page) => page.flatMap((row) => found.get(row.id) ?? [])
      )
    }

    const rows = yield* db.select({ id: posts.xPostId, createdAt: posts.createdAt }).from(posts).where(
      and(filters, before(posts.createdAt, posts.xPostId, cursor))
    ).orderBy(desc(posts.createdAt), desc(posts.xPostId)).limit(size + 1).pipe(Effect.orDie)
    const found = yield* cards.cards(userId, rows.map((row) => row.id))
    return pageOf(
      rows,
      size,
      (row) => ({ at: row.createdAt.epochMilliseconds, key: row.id }),
      (page) => page.flatMap((row) => found.get(row.id) ?? [])
    )
  })
})
