import type { Account } from "@envoyos/tide-domain/accounts/Account"
import type { AccountId, UserId, XUserId } from "@envoyos/tide-domain/Ids"
import { type PersonSignals, THRESHOLDS } from "@envoyos/tide-domain/people/SmartLists"
import { and, type Column, count, desc, eq, gte, inArray, isNotNull, lte, max, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { actions, views } from "../activity/tables.ts"
import { interactions } from "../engagement/tables.ts"
import { MemoryReads } from "../memory/MemoryReads.ts"
import { posts } from "../posts/tables.ts"
import { Topics } from "../topics/Topics.ts"
import { people, peopleSnapshots, relationshipChanges, relationships } from "./tables.ts"

/**
 * What put a person in a list, beside the rules' signals: their latest interaction with the account.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Signals extends PersonSignals {
  readonly lastInteractionAt: number | null
}

/**
 * What counts as recent: signals of this many days.
 *
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const RECENT_DAYS = 21
const EARLIER_DAYS = 30
const GROWTH_DAYS = 30
/** A person is in the account's niche when at least this share of their posts tide saw are on its pillars. */
const NICHE_SHARE = 0.5
const NICHE_MIN_POSTS = 3

/**
 * The account's actions that count as interacting with a person or their posts.
 *
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const INTERACTING: ReadonlyArray<string> = ["like", "repost", "reply", "quote", "bookmark", "share", "follow"]

/**
 * Reads of the people around an account. `read` gives the signals of everyone, or of `only` one person, from a few
 * grouped queries. Posts read, the niche and growth are costly over thousands of people: ask for them (`needs`) only for
 * the lists whose rules use them. A database failure is a defect. `readsOf` counts the posts read of each author alone.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const peopleSignals = Effect.gen(function*() {
  const db = yield* Database
  const memory = yield* MemoryReads
  const topics = yield* Topics

  // Posts of each author the account kept on screen since `since`, for `authors` or everyone: by the author each
  // view holds, so no post is looked up. Distinct pairs, then their authors: hashed, not sorted (sorting tens of
  // thousands of text pairs by collation is the slow part).
  const readsOf = (
    owner: UserId,
    account: AccountId,
    since: DateTime.Utc,
    authors?: ReadonlyArray<XUserId>
  ) => {
    const read = db.selectDistinct({ author: views.authorXUserId, xPostId: views.xPostId }).from(views).where(
      and(
        eq(views.userId, owner),
        eq(views.accountId, account),
        authors === undefined ? isNotNull(views.authorXUserId) : inArray(views.authorXUserId, [...authors]),
        gte(views.at, since)
      )
    ).as("read")
    return db.select({ xUserId: sql<XUserId>`${read.author}`, read: sql<number>`count(*)::int` }).from(read)
      .groupBy(read.author)
  }

  const read = Effect.fnUntraced(function*(
    userId: UserId,
    account: Account,
    only: XUserId | undefined,
    needs: { readonly read: boolean; readonly niche: boolean; readonly growth: boolean }
  ) {
    const now = yield* DateTime.now
    const ago = (days: number) => DateTime.subtractDuration(now, Duration.days(days))
    const recent = ago(RECENT_DAYS)
    const earlier = ago(RECENT_DAYS + EARLIER_DAYS)
    const person = (column: Column) => only === undefined ? undefined : eq(column, only)

    // Thousands of rows: only the columns needed, and times as milliseconds rather than dates (cheaper to read).
    const millisOf = (at: unknown) => sql<number | null>`(extract(epoch from ${at}) * 1000)::float8`
    // The account's actions on a person, or on their posts (by the author each action holds).
    const target = sql<XUserId | null>`coalesce(${actions.xUserId}, ${actions.authorXUserId})`
    // Followers 30 days ago: the latest count from then or before, from the newest end of the person's snapshots.
    const followersBefore = (owner: Column, person: Column) =>
      sql<number | null>`(${
        db.select({ followers: peopleSnapshots.followers }).from(peopleSnapshots).where(and(
          eq(peopleSnapshots.userId, owner),
          eq(peopleSnapshots.xUserId, person),
          lte(peopleSnapshots.capturedAt, ago(GROWTH_DAYS))
        )).orderBy(desc(peopleSnapshots.capturedAt)).limit(1)
      })`
    const nothing = sql<number | null>`null::int`

    // Independent reads, each on its own connection: the signals take as long as the slowest, not their sum.
    const { changes, fromAccount, fromThem, reading, standing } = yield* Effect.all(
      {
        // Most people around the account stand towards it: their counts come joined, not looked up by id.
        standing: db.select({
          xUserId: relationships.xUserId,
          following: relationships.following,
          followedBy: relationships.followedBy,
          followers: people.followers,
          followersBefore: needs.growth ? followersBefore(relationships.userId, relationships.xUserId) : nothing
        }).from(relationships).innerJoin(
          people,
          and(eq(people.userId, relationships.userId), eq(people.xUserId, relationships.xUserId))
        ).where(
          and(
            eq(relationships.userId, userId),
            eq(relationships.accountId, account.id),
            person(relationships.xUserId)
          )
        ),

        fromThem: db.select({
          xUserId: interactions.xUserId,
          recent: sql<number>`count(*) filter (where ${interactions.at} >= ${DateTime.toDateUtc(recent)})::int`,
          earlier: sql<number>`count(*) filter (where ${interactions.at} < ${DateTime.toDateUtc(recent)})::int`,
          last: millisOf(max(interactions.at))
        }).from(interactions).where(and(
          eq(interactions.userId, userId),
          eq(interactions.accountId, account.id),
          gte(interactions.at, earlier),
          person(interactions.xUserId)
        )).groupBy(interactions.xUserId),

        fromAccount: db.select({
          xUserId: target,
          recent: sql<number>`count(*) filter (where ${actions.at} >= ${DateTime.toDateUtc(recent)})::int`,
          earlier: sql<number>`count(*) filter (where ${actions.at} < ${DateTime.toDateUtc(recent)})::int`,
          last: millisOf(max(actions.at))
        }).from(actions).where(
          and(
            eq(actions.userId, userId),
            eq(actions.accountId, account.id),
            inArray(actions.kind, [...INTERACTING]),
            gte(actions.at, earlier),
            only === undefined ? undefined : sql`${target} = ${only}`
          )
        ).groupBy(target),

        reading: needs.read
          ? readsOf(userId, account.id, recent, only === undefined ? undefined : [only])
          : Effect.succeed([]),

        changes: db.select({
          xUserId: relationshipChanges.xUserId,
          change: relationshipChanges.change,
          at: millisOf(max(relationshipChanges.at))
        }).from(relationshipChanges).where(and(
          eq(relationshipChanges.userId, userId),
          eq(relationshipChanges.accountId, account.id),
          inArray(relationshipChanges.change, ["followedBy", "unfollowedBy"]),
          person(relationshipChanges.xUserId)
        )).groupBy(relationshipChanges.xUserId, relationshipChanges.change)
      },
      { concurrency: "unbounded" }
    )

    const byId = <A extends { xUserId: XUserId | null }>(rows: ReadonlyArray<A>) =>
      new Map(rows.flatMap((row) => row.xUserId === null ? [] : [[row.xUserId, row] as const]))
    const ids = new Set([
      ...standing.map((row) => row.xUserId),
      ...fromThem.map((row) => row.xUserId),
      ...fromAccount.flatMap((row) => row.xUserId === null ? [] : [row.xUserId]),
      ...reading.map((row) => row.xUserId),
      ...changes.map((row) => row.xUserId)
    ])
    // The account itself is never in its own lists.
    if (account.xUserId !== null) ids.delete(account.xUserId)
    if (ids.size === 0) return new Map<XUserId, Signals>()

    // The few people around the account who don't stand towards it: their counts by id, the ids as one array
    // parameter.
    const standings = byId(standing)
    const unrelated = [...ids].filter((xUserId) => !standings.has(xUserId))
    const others = unrelated.length === 0 ? [] : yield* db.select({
      xUserId: people.xUserId,
      followers: people.followers,
      followersBefore: needs.growth ? followersBefore(people.userId, people.xUserId) : nothing
    }).from(people).where(
      and(eq(people.userId, userId), sql`${people.xUserId} = any(${sql.param(unrelated)}::text[])`)
    )
    const counts = new Map([...standing, ...others].map((row) => [row.xUserId, row]))

    // Being in the niche matters only to followers between the two notable counts: read for them alone.
    const maybeNotable = standing.flatMap((row) =>
      row.followedBy && row.followers >= THRESHOLDS.notableInNiche && row.followers < THRESHOLDS.notable
        ? [row.xUserId]
        : []
    )
    const pillars = needs.niche ? (yield* memory.brief(userId, account.id)).pillars : []
    const niche = !needs.niche || pillars.length === 0 || maybeNotable.length === 0 ?
      [] :
      yield* db.select({
        xUserId: posts.authorXUserId,
        posts: count(),
        onTopic: sql<number>`count(*) filter (where ${topics.onAny(pillars)})::int`
      }).from(posts).where(and(eq(posts.userId, userId), inArray(posts.authorXUserId, maybeNotable))).groupBy(
        posts.authorXUserId
      )

    const theirs = byId(fromThem)
    const ours = byId(fromAccount)
    const reads = byId(reading)
    const topical = byId(niche)
    const changedAt = new Map(changes.map((row) => [`${row.change}:${row.xUserId}`, row.at]))
    const lastChange = (xUserId: XUserId, change: "followedBy" | "unfollowedBy") =>
      changedAt.get(`${change}:${xUserId}`) ?? null

    return new Map([...ids].map((xUserId): [XUserId, Signals] => {
      const them = theirs.get(xUserId)
      const us = ours.get(xUserId)
      const topicalRow = topical.get(xUserId)
      const last = [them?.last, us?.last].flatMap((at) => at === null || at === undefined ? [] : [at])
      return [xUserId, {
        follows: standings.get(xUserId)?.following ?? false,
        followedBy: standings.get(xUserId)?.followedBy ?? false,
        followers: counts.get(xUserId)?.followers ?? 0,
        followersBefore: counts.get(xUserId)?.followersBefore ?? null,
        fromThem: { recent: them?.recent ?? 0, earlier: them?.earlier ?? 0 },
        fromAccount: { recent: us?.recent ?? 0, earlier: us?.earlier ?? 0 },
        read: reads.get(xUserId)?.read ?? 0,
        followedAt: lastChange(xUserId, "followedBy"),
        unfollowedAt: lastChange(xUserId, "unfollowedBy"),
        inNiche: topicalRow !== undefined && topicalRow.posts >= NICHE_MIN_POSTS &&
          topicalRow.onTopic / topicalRow.posts >= NICHE_SHARE,
        lastInteractionAt: last.length === 0 ? null : Math.max(...last)
      }]
    }))
  }, Effect.orDie)

  return { read, readsOf } as const
})
