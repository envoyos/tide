import { type InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId, XUserId } from "@envoyos/tide-domain/Ids"
import { circleRank } from "@envoyos/tide-domain/people/Circles"
import { PersonStats } from "@envoyos/tide-domain/people/PeopleStats"
import { type PersonStanding, WaitingPerson } from "@envoyos/tide-domain/people/Person"
import { WAITING_DAYS } from "@envoyos/tide-domain/people/Waiting"
import { OpenStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { and, asc, eq, exists, gte, inArray, isNull, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { cursorOf, DEFAULT_PAGE_SIZE, type Page, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { MemoryReads } from "../memory/MemoryReads.ts"
import { PostCards } from "../posts/PostCards.ts"
import { posts } from "../posts/tables.ts"
import { suggestions } from "../suggestions/tables.ts"
import { PeopleStatsRefresh } from "./PeopleStatsRefresh.ts"
import { people, peopleStats } from "./tables.ts"

type Row = typeof peopleStats.$inferSelect

const toStats = (row: Row) =>
  new PersonStats({
    accountId: row.accountId,
    xUserId: row.xUserId,
    theirReplies30d: row.theirReplies30d,
    yourReplies30d: row.yourReplies30d,
    theirMentions30d: row.theirMentions30d,
    theirLikes30d: row.theirLikes30d,
    yourQuotes30d: row.yourQuotes30d,
    lastFromThemAt: row.lastFromThemAt,
    lastFromYouAt: row.lastFromYouAt,
    waitingSince: row.waitingSince,
    waitingPostId: row.waitingPostId,
    computedAt: row.computedAt
  })

/**
 * How each person and each of the user's accounts answer each other, kept in `people_stats`: 30-day counts both ways
 * and who waits for an answer (`waitingOf`), refreshed for the people a parse touched and for everyone nightly. A
 * waiting person clears when a capture shows the account's reply in that conversation, when the userId says done, or
 * after `WAITING_DAYS`. Posts deleted on X count for nothing.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class PeopleStats extends Context.Service<PeopleStats, {
  /**
   * Recomputes the account's rows for these people, or for everyone it answered or heard from in 30 days (rows of
   * people with nothing left are removed). Idempotent: the same captures write the same rows. Returns how many rows.
   */
  readonly refresh: (
    userId: UserId,
    accountId: AccountId,
    xUserIds?: ReadonlyArray<XUserId> | undefined
  ) => Effect.Effect<number>
  /** After a parse: refreshes the people it touched, per account, and tells the user's open tabs. */
  readonly afterParse: (
    userId: UserId,
    touched: ReadonlyArray<{ readonly accountId: AccountId; readonly xUserId: XUserId }>
  ) => Effect.Effect<void>
  /** People waiting, closest circle first, then the longest waiting; one account's, or every account's. */
  readonly waiting: (userId: UserId, query: {
    readonly account?: AccountId | undefined
    readonly pageSize?: number | undefined
    readonly pageToken?: string | undefined
  }) => Effect.Effect<Page<WaitingPerson>, NotFound | InvalidRequest>
  /** People waiting, the longest waiting first, at most `limit`. */
  readonly longestWaiting: (userId: UserId, limit: number) => Effect.Effect<ReadonlyArray<WaitingPerson>>
  /**
   * How many people wait, as `waiting` would list them: per account, and once each across `accounts` (every account
   * without them).
   */
  readonly waitingCount: (
    userId: UserId,
    accounts?: ReadonlyArray<AccountId> | undefined
  ) => Effect.Effect<{ readonly byAccount: ReadonlyMap<AccountId, number>; readonly people: number }>
  /** A person's rows with each account. */
  readonly of: (userId: UserId, xUserId: XUserId) => Effect.Effect<ReadonlyArray<PersonStats>>
  /** The userId's "Done": the person waits no more, until a newer post of theirs. */
  readonly done: (userId: UserId, accountId: AccountId, xUserId: XUserId) => Effect.Effect<void, NotFound>
  /**
   * The nightly run, once the user's clock passed `NIGHTLY_AT`: each account not yet refreshed whole on their day (some
   * row computed before it) refreshed whole. Returns how many accounts it refreshed.
   */
  readonly sweep: (userId: UserId) => Effect.Effect<number>
}>()("@envoyos/tide-server/PeopleStats") {
  static readonly layer = Layer.effect(
    PeopleStats,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const memory = yield* MemoryReads
      const cards = yield* PostCards
      const live = yield* LiveEvents
      const refreshing = yield* PeopleStatsRefresh

      // Circles are memory, per account.
      const standingsOf = Effect.fnUntraced(function*(userId: UserId, rows: ReadonlyArray<Row>) {
        const byAccount = new Map<AccountId, Array<Row>>()
        for (const row of rows) byAccount.set(row.accountId, [...(byAccount.get(row.accountId) ?? []), row])
        const standings = new Map<string, PersonStanding>()
        for (const [accountId, group] of byAccount) {
          const found = yield* memory.standings(userId, group.map((row) => row.xUserId), accountId)
          for (const row of group) {
            standings.set(`${accountId}:${row.xUserId}`, found.get(row.xUserId) ?? { circle: null, reply: null })
          }
        }
        return standings
      })

      // The rows as people waiting, with their post and its open reply suggestion.
      const waitingPeople = Effect.fnUntraced(function*(
        userId: UserId,
        rows: ReadonlyArray<Row>,
        standings: ReadonlyMap<string, PersonStanding>
      ) {
        const found = yield* cards.cards(userId, rows.flatMap((row) => row.waitingPostId ?? []))
        const postIds = [...found.values()].map((card) => card.post.id)
        const open = postIds.length === 0 ? [] : yield* db.select({
          id: suggestions.id,
          accountId: suggestions.accountId,
          target: suggestions.targetPostId
        }).from(suggestions).where(and(
          eq(suggestions.userId, userId),
          inArray(suggestions.targetPostId, postIds),
          inArray(suggestions.status, [...OpenStatus.literals]),
          inArray(suggestions.kind, ["mentionReply", "reply"])
        )).pipe(Effect.orDie)

        return rows.flatMap((row) => {
          // A post deleted since has no card: nothing waits on it.
          const card = row.waitingPostId === null ? undefined : found.get(row.waitingPostId)
          if (card === undefined || card.author === null) return []
          return [
            new WaitingPerson({
              accountId: row.accountId,
              person: card.author,
              post: card,
              standing: standings.get(`${row.accountId}:${row.xUserId}`) ?? { circle: null, reply: null },
              waitingSince: row.waitingSince!,
              suggestionId: open.find((each) => each.accountId === row.accountId && each.target === row.waitingPostId)
                ?.id ?? null,
              stats: toStats(row)
            })
          ]
        })
      })

      // Rows still waiting, within the days a wait lasts.
      const stillWaiting = (now: DateTime.Utc) =>
        gte(peopleStats.waitingSince, DateTime.subtractDuration(now, Duration.days(WAITING_DAYS)))

      // Rows `waitingPeople` keeps: the post is there, and so is its author.
      const shown = exists(
        db.select({ one: sql`1` }).from(posts).innerJoin(
          people,
          and(eq(people.userId, posts.userId), eq(people.xUserId, posts.authorXUserId))
        ).where(and(
          eq(posts.userId, peopleStats.userId),
          eq(posts.xPostId, peopleStats.waitingPostId),
          isNull(posts.deletedAt)
        ))
      )

      const waiting = Effect.fn("PeopleStats.waiting")(function*(userId: UserId, query: {
        readonly account?: AccountId | undefined
        readonly pageSize?: number | undefined
        readonly pageToken?: string | undefined
      }) {
        if (query.account !== undefined) yield* accounts.get(userId, query.account)
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE
        const rows = yield* db.select().from(peopleStats).where(and(
          eq(peopleStats.userId, userId),
          query.account === undefined ? undefined : eq(peopleStats.accountId, query.account),
          stillWaiting(yield* DateTime.now)
        )).pipe(Effect.orDie)

        // Ranked by circle, then paged by (rank, since, account, person).
        const standings = yield* standingsOf(userId, rows)
        const keyOf = (row: Row) =>
          `${String(row.waitingSince!.epochMilliseconds).padStart(15, "0")}:${row.accountId}:${row.xUserId}`
        const rankOf = (row: Row) => circleRank(standings.get(`${row.accountId}:${row.xUserId}`)?.circle ?? null)
        const ordered = rows.toSorted((a, b) => rankOf(a) - rankOf(b) || keyOf(a).localeCompare(keyOf(b)))
          .filter((row) =>
            cursor === undefined || rankOf(row) > cursor.at || (rankOf(row) === cursor.at && keyOf(row) > cursor.key)
          ).slice(0, size + 1)
        const items = yield* waitingPeople(userId, ordered.slice(0, size), standings)

        return pageOf(ordered, size, (row) => ({ at: rankOf(row), key: keyOf(row) }), () => items)
      })

      const longestWaiting = Effect.fn("PeopleStats.longestWaiting")(function*(userId: UserId, limit: number) {
        const rows = yield* db.select().from(peopleStats).where(and(
          eq(peopleStats.userId, userId),
          stillWaiting(yield* DateTime.now),
          shown
        )).orderBy(asc(peopleStats.waitingSince), asc(peopleStats.accountId), asc(peopleStats.xUserId)).limit(limit)
          .pipe(Effect.orDie)
        return yield* waitingPeople(userId, rows, yield* standingsOf(userId, rows))
      })

      const waitingCount = Effect.fn("PeopleStats.waitingCount")(function*(
        userId: UserId,
        accountIds?: ReadonlyArray<AccountId> | undefined
      ) {
        if (accountIds?.length === 0) return { byAccount: new Map<AccountId, number>(), people: 0 }
        // Per account, and once each across them (the row that groups no account).
        const rows = yield* db.select({
          accountId: peopleStats.accountId,
          across: sql<boolean>`grouping(${peopleStats.accountId}) = 1`,
          people: sql<number>`count(distinct ${peopleStats.xUserId})::int`
        }).from(peopleStats).where(and(
          eq(peopleStats.userId, userId),
          accountIds === undefined ? undefined : inArray(peopleStats.accountId, accountIds),
          stillWaiting(yield* DateTime.now),
          shown
        )).groupBy(sql`grouping sets ((${peopleStats.accountId}), ())`).pipe(Effect.orDie)
        return {
          byAccount: new Map(rows.flatMap((row) => row.across ? [] : [[row.accountId, row.people]])),
          people: rows.find((row) => row.across)?.people ?? 0
        }
      })

      const of = Effect.fn("PeopleStats.of")(function*(userId: UserId, xUserId: XUserId) {
        const rows = yield* db.select().from(peopleStats).where(
          and(eq(peopleStats.userId, userId), eq(peopleStats.xUserId, xUserId))
        ).orderBy(peopleStats.accountId).pipe(Effect.orDie)
        return rows.map(toStats)
      })

      const done = Effect.fn("PeopleStats.done")(function*(userId: UserId, accountId: AccountId, xUserId: XUserId) {
        yield* accounts.get(userId, accountId)
        const [row] = yield* db.update(peopleStats).set({
          doneAt: yield* DateTime.now,
          waitingSince: null,
          waitingPostId: null
        }).where(and(
          eq(peopleStats.userId, userId),
          eq(peopleStats.accountId, accountId),
          eq(peopleStats.xUserId, xUserId)
        )).returning({ xUserId: peopleStats.xUserId }).pipe(Effect.orDie)
        if (row === undefined) return yield* new NotFound({ resource: "person", id: xUserId })
        yield* live.publish(userId, "waiting.changed")
      })

      return PeopleStats.of({ ...refreshing, waiting, longestWaiting, waitingCount, of, done })
    })
  )
}
