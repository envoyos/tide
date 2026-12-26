// How `people_stats` is computed, as `PeopleStats` offers it: from the captured posts, replies and likes of the last
// 30 days, for the people a parse touched and for everyone nightly.
import type { AccountId, UserId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { waitingOf } from "@envoyos/tide-domain/people/Waiting"
import { dayOf, hasPassed } from "@envoyos/tide-domain/time/LocalClock"
import { and, eq, gte, inArray, isNotNull, isNull, min, ne, notInArray, or, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { actions } from "../activity/tables.ts"
import { interactions } from "../engagement/tables.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { posts } from "../posts/tables.ts"
import { UserSettings } from "../settings/UserSettings.ts"
import { people, peopleStats } from "./tables.ts"

/** Counts cover this many days. */
const STATS_DAYS = 30

/** The nightly run waits for this time on each user's clock. */
const NIGHTLY_AT = "03:30"

const quotedPosts = alias(posts, "quoted")

// One person's tallies while a refresh reads.
interface Tally {
  theirReplies: number
  theirMentions: number
  theirLikes: number
  yourReplies: number
  yourQuotes: number
  lastFromThem: number | null
  lastFromYou: number | null
  fromThem: Array<{ readonly postId: XPostId; readonly at: number; readonly conversationId: string }>
  fromAccount: Array<{ readonly at: number; readonly conversationId: string }>
}

const later = (a: number | null, b: number) => a === null || b > a ? b : a

/**
 * Computes the rows, on the app's database and live events.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const PeopleStatsRefresh = Effect.gen(function*() {
  const db = yield* Database
  const accounts = yield* Accounts
  const live = yield* LiveEvents
  const settings = yield* UserSettings

  const refresh = Effect.fn("PeopleStats.refresh")(function*(
    userId: UserId,
    accountId: AccountId,
    xUserIds?: ReadonlyArray<XUserId> | undefined
  ) {
    const account = yield* accounts.get(userId, accountId).pipe(Effect.orDie)
    const me = account.xUserId
    if (me === null) return 0
    const scoped = xUserIds === undefined ? undefined : [...new Set(xUserIds)].filter((id) => id !== me)
    if (scoped !== undefined && scoped.length === 0) return 0
    const now = yield* DateTime.now
    const since = DateTime.subtractDuration(now, Duration.days(STATS_DAYS))
    const shown = and(eq(posts.userId, userId), isNull(posts.deletedAt), sql`${posts.post}->>'repostOf' is null`)

    // Their posts that reply to, quote or mention the account: what the mentions list reads.
    const replied = sql`${posts.post}->'replyTo'->>'userId' = ${me}`
    const mentioned = sql`${posts.post}->'entities'->'mentions' @> ${JSON.stringify([{ xUserId: me }])}::jsonb`
    const quoted = inArray(
      sql`${posts.post}->>'quoteOf'`,
      db.select({ id: quotedPosts.xPostId }).from(quotedPosts).where(
        and(eq(quotedPosts.userId, userId), eq(quotedPosts.authorXUserId, me))
      )
    )
    const theirs = yield* db.select({
      postId: posts.xPostId,
      author: posts.authorXUserId,
      at: posts.createdAt,
      conversationId: sql<string>`${posts.post}->>'conversationId'`,
      replied: sql<boolean>`${replied}`
    }).from(posts).where(and(
      shown,
      ne(posts.authorXUserId, me),
      gte(posts.createdAt, since),
      or(replied, mentioned, quoted),
      scoped === undefined ? undefined : inArray(posts.authorXUserId, scoped)
    )).pipe(Effect.orDie)

    // The account's replies and quotes: whom they answered, and in which conversation.
    const answeredTo = sql<XUserId | null>`${posts.post}->'replyTo'->>'userId'`
    const yours = yield* db.select({
      at: posts.createdAt,
      conversationId: sql<string>`${posts.post}->>'conversationId'`,
      repliedTo: answeredTo,
      quotedAuthor: quotedPosts.authorXUserId
    }).from(posts).leftJoin(
      quotedPosts,
      and(eq(quotedPosts.userId, posts.userId), eq(quotedPosts.xPostId, sql`${posts.post}->>'quoteOf'`))
    ).where(and(
      shown,
      eq(posts.authorXUserId, me),
      gte(posts.createdAt, since),
      or(isNotNull(answeredTo), isNotNull(quotedPosts.xPostId)),
      scoped === undefined ? undefined : or(inArray(answeredTo, scoped), inArray(quotedPosts.authorXUserId, scoped))
    )).pipe(Effect.orDie)

    // Replies the account sent that no capture showed as a post yet: X's own request names the post answered.
    const theirIds = theirs.map((row) => row.postId)
    const sent = theirIds.length === 0 ? [] : yield* db.select({ postId: actions.xPostId, at: actions.at })
      .from(actions).where(and(
        eq(actions.userId, userId),
        eq(actions.accountId, accountId),
        eq(actions.kind, "reply"),
        inArray(actions.xPostId, theirIds)
      )).pipe(Effect.orDie)

    const likes = yield* db.select({ person: interactions.xUserId, at: interactions.at }).from(interactions).where(
      and(
        eq(interactions.userId, userId),
        eq(interactions.accountId, accountId),
        eq(interactions.kind, "liked"),
        gte(interactions.at, since),
        scoped === undefined ? undefined : inArray(interactions.xUserId, scoped)
      )
    ).pipe(Effect.orDie)

    const tallies = new Map<XUserId, Tally>()
    const tallyOf = (person: XUserId) => {
      const known = tallies.get(person)
      if (known !== undefined) return known
      const made: Tally = {
        theirReplies: 0,
        theirMentions: 0,
        theirLikes: 0,
        yourReplies: 0,
        yourQuotes: 0,
        lastFromThem: null,
        lastFromYou: null,
        fromThem: [],
        fromAccount: []
      }
      tallies.set(person, made)
      return made
    }
    const theirPost = new Map(theirs.map((row) => [row.postId, row]))
    for (const row of theirs) {
      const tally = tallyOf(row.author)
      if (row.replied) tally.theirReplies++
      else tally.theirMentions++
      tally.lastFromThem = later(tally.lastFromThem, row.at.epochMilliseconds)
      tally.fromThem.push({
        postId: row.postId,
        at: row.at.epochMilliseconds,
        conversationId: row.conversationId
      })
    }
    for (const row of yours) {
      const person = row.repliedTo ?? row.quotedAuthor
      if (person === null || person === me) continue
      const tally = tallyOf(person)
      if (row.repliedTo !== null) tally.yourReplies++
      else tally.yourQuotes++
      tally.lastFromYou = later(tally.lastFromYou, row.at.epochMilliseconds)
      tally.fromAccount.push({ at: row.at.epochMilliseconds, conversationId: row.conversationId })
    }
    for (const action of sent) {
      const answered = action.postId === null ? undefined : theirPost.get(action.postId)
      if (answered === undefined) continue
      tallyOf(answered.author).fromAccount.push({
        at: action.at.epochMilliseconds,
        conversationId: answered.conversationId
      })
    }
    for (const like of likes) {
      const tally = tallyOf(like.person)
      tally.theirLikes++
      tally.lastFromThem = later(tally.lastFromThem, like.at.epochMilliseconds)
    }

    // Only people tide keeps a profile of have a row.
    const known = tallies.size === 0 ? [] : yield* db.select({ id: people.xUserId }).from(people).where(
      and(eq(people.userId, userId), inArray(people.xUserId, [...tallies.keys()]))
    ).pipe(Effect.orDie)
    const stored = yield* db.select({ xUserId: peopleStats.xUserId, doneAt: peopleStats.doneAt }).from(peopleStats)
      .where(and(
        eq(peopleStats.userId, userId),
        eq(peopleStats.accountId, accountId),
        scoped === undefined ? undefined : inArray(peopleStats.xUserId, scoped)
      )).pipe(Effect.orDie)
    const doneAt = new Map(stored.map((row) => [row.xUserId, row.doneAt]))
    const at = (ms: number | null) => ms === null ? null : DateTime.makeUnsafe(ms)

    const rows = known.map(({ id }) => {
      const tally = tallies.get(id)!
      const done = doneAt.get(id) ?? null
      const waiting = waitingOf({
        fromThem: tally.fromThem,
        fromAccount: tally.fromAccount,
        doneAt: done?.epochMilliseconds ?? null,
        now: now.epochMilliseconds
      })
      return {
        userId,
        accountId,
        xUserId: id,
        theirReplies30d: tally.theirReplies,
        yourReplies30d: tally.yourReplies,
        theirMentions30d: tally.theirMentions,
        theirLikes30d: tally.theirLikes,
        yourQuotes30d: tally.yourQuotes,
        lastFromThemAt: at(tally.lastFromThem),
        lastFromYouAt: at(tally.lastFromYou),
        waitingSince: at(waiting?.since ?? null),
        waitingPostId: waiting?.postId ?? null,
        doneAt: done,
        computedAt: now
      }
    })

    yield* db.transaction(Effect.fnUntraced(function*(tx) {
      // People with nothing in 30 days have no row.
      yield* tx.delete(peopleStats).where(and(
        eq(peopleStats.userId, userId),
        eq(peopleStats.accountId, accountId),
        scoped === undefined ? undefined : inArray(peopleStats.xUserId, scoped),
        rows.length === 0 ? undefined : notInArray(peopleStats.xUserId, rows.map((row) => row.xUserId))
      ))
      if (rows.length === 0) return
      yield* tx.insert(peopleStats).values(rows).onConflictDoUpdate({
        target: [peopleStats.userId, peopleStats.accountId, peopleStats.xUserId],
        set: {
          theirReplies30d: sql`excluded.their_replies_30d`,
          yourReplies30d: sql`excluded.your_replies_30d`,
          theirMentions30d: sql`excluded.their_mentions_30d`,
          theirLikes30d: sql`excluded.their_likes_30d`,
          yourQuotes30d: sql`excluded.your_quotes_30d`,
          lastFromThemAt: sql`excluded.last_from_them_at`,
          lastFromYouAt: sql`excluded.last_from_you_at`,
          waitingSince: sql`excluded.waiting_since`,
          waitingPostId: sql`excluded.waiting_post_id`,
          computedAt: sql`excluded.computed_at`
        }
      })
    })).pipe(Effect.orDie)
    return rows.length
  })

  const afterParse = Effect.fn("PeopleStats.afterParse")(function*(
    userId: UserId,
    touched: ReadonlyArray<{ readonly accountId: AccountId; readonly xUserId: XUserId }>
  ) {
    const byAccount = new Map<AccountId, Set<XUserId>>()
    for (const { accountId, xUserId } of touched) {
      byAccount.set(accountId, (byAccount.get(accountId) ?? new Set()).add(xUserId))
    }
    for (const [accountId, ids] of byAccount) {
      yield* refresh(userId, accountId, [...ids])
      yield* live.publish(userId, "waiting.changed")
    }
  })

  const sweep = Effect.fn("PeopleStats.sweep")(function*(userId: UserId) {
    const now = yield* DateTime.now
    const { timeZone } = yield* settings.get(userId)
    if (!hasPassed(now, timeZone, NIGHTLY_AT)) return 0
    // A whole refresh rewrites every row it keeps, so an account whose oldest row is from today needs none.
    // A parse's refresh leaves the rows it did not touch older, so it stands in only when it touched them all.
    const oldest = yield* db.select({ accountId: peopleStats.accountId, at: min(peopleStats.computedAt) })
      .from(peopleStats).where(eq(peopleStats.userId, userId)).groupBy(peopleStats.accountId)
      .pipe(Effect.orDie)
    const today = dayOf(now.epochMilliseconds, timeZone)
    const due = (yield* accounts.list(userId)).filter((account) => {
      const at = oldest.find((row) => row.accountId === account.id)?.at
      return at === undefined || at === null || dayOf(at.epochMilliseconds, timeZone) !== today
    })
    for (const account of due) yield* refresh(userId, account.id)
    return due.length
  })

  return { refresh, afterParse, sweep } as const
})
