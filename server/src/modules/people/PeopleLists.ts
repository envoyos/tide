import type { Account } from "@envoyos/tide-domain/accounts/Account"
import type { SmartListCounts } from "@envoyos/tide-domain/api/PeopleApi"
import { InvalidRequest, type NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId, XUserId } from "@envoyos/tide-domain/Ids"
import { ListedPerson } from "@envoyos/tide-domain/people/Person"
import {
  isInList,
  listCounts,
  listsOf,
  type PersonSignals,
  type SmartList,
  THRESHOLDS
} from "@envoyos/tide-domain/people/SmartLists"
import { and, type Column, count, desc, eq, gte, inArray, isNotNull, lte, max, sql } from "drizzle-orm"
import * as Cache from "effect/Cache"
import * as Context from "effect/Context"
import * as Data from "effect/Data"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { type Cursor, cursorOf, DEFAULT_PAGE_SIZE, type Page, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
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

const RECENT_DAYS = 21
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

// A smart list's place: the most recently active first, then the most followed, then by id. Its page cursor holds the
// place as `at` and `followers:xUserId`.
interface Place {
  readonly at: number
  readonly followers: number
  readonly xUserId: string
}

interface Member extends Place {
  readonly xUserId: XUserId
  readonly signals: Signals
}

// A page walk: one user's pages of one list for one account.
class Walk extends Data.Class<{ readonly userId: UserId; readonly account: AccountId; readonly list: SmartList }> {}

// Walks kept at once, and how long a walk's later pages read page 1's members.
const WALKS = 64
const WALK_TTL = Duration.minutes(5)

// The costly signals only some lists' rules read: posts read, the niche and followers 30 days ago.
const needsOf = (list: SmartList) => ({
  read: list === "readNotEngaged",
  niche: list === "notableFollowers",
  growth: list === "rising"
})

const listOrder = (a: Place, b: Place) =>
  b.at - a.at || b.followers - a.followers || (a.xUserId === b.xUserId ? 0 : a.xUserId < b.xUserId ? -1 : 1)

const placeOf = (cursor: Cursor): Effect.Effect<Place, InvalidRequest> => {
  const split = cursor.key.indexOf(":")
  const followers = Number(cursor.key.slice(0, split))
  return split <= 0 || !Number.isSafeInteger(followers)
    ? Effect.fail(new InvalidRequest({ field: "pageToken", problem: "invalid" }))
    : Effect.succeed({ at: cursor.at, followers, xUserId: cursor.key.slice(split + 1) })
}

/**
 * The smart lists of the people around one of the user's accounts (`@envoyos/tide-domain/people/SmartLists`): each person's
 * signals read from the captures in a few grouped queries, then the domain's rules.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class PeopleLists extends Context.Service<PeopleLists, {
  /** Every person with any signal around the account, by X id. */
  readonly signals: (userId: UserId, account: AccountId) => Effect.Effect<ReadonlyMap<XUserId, Signals>, NotFound>
  /** The people in `list` for the account, the most recently active first. */
  readonly list: (userId: UserId, list: SmartList, query: {
    readonly account: AccountId
    readonly pageSize?: number | undefined
    readonly pageToken?: string | undefined
  }) => Effect.Effect<Page<ListedPerson>, NotFound | InvalidRequest>
  /** How many people each list holds for the account: everyone's signals read once, every list's rule over them. */
  readonly counts: (userId: UserId, account: AccountId) => Effect.Effect<SmartListCounts, NotFound>
  /** The lists one person is in for the account. */
  readonly listsOf: (
    userId: UserId,
    account: AccountId,
    xUserId: XUserId
  ) => Effect.Effect<ReadonlyArray<SmartList>, NotFound>
}>()("@envoyos/tide-server/PeopleLists") {
  static readonly layer = Layer.effect(
    PeopleLists,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const memory = yield* MemoryReads
      const topics = yield* Topics

      // The account's people's signals; database failures are defects (the account was found).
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

      // The signals of everyone around the account (or `only` one person). Posts read and the niche are costly over
      // thousands of people: read only for the lists whose rules use them (`needs`).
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

      const signals = Effect.fn("PeopleLists.signals")(function*(userId: UserId, accountId: AccountId, only?: XUserId) {
        return yield* read(userId, yield* accounts.get(userId, accountId), only, {
          read: true,
          niche: true,
          growth: true
        })
      })

      // The members of `list`, in its order: every person's signals, then the list's rule.
      const membersOf = Effect.fnUntraced(function*(userId: UserId, account: Account, list: SmartList) {
        const now = (yield* DateTime.now).epochMilliseconds
        const all = yield* read(userId, account, undefined, needsOf(list))
        // The most recently active first: an interaction, a follow or an unfollow, whichever is latest.
        const activeAt = (signals: Signals) =>
          Math.max(signals.lastInteractionAt ?? 0, signals.followedAt ?? 0, signals.unfollowedAt ?? 0)
        return [...all].filter(([, signals]) => isInList(list, signals, now)).map(([xUserId, signals]): Member => ({
          xUserId,
          followers: signals.followers,
          signals,
          at: activeAt(signals)
        })).sort(listOrder)
      })

      // A walk through a list's pages reads the members page 1 found, so each later page costs only its own people.
      const walks = yield* Cache.make({
        capacity: WALKS,
        timeToLive: WALK_TTL,
        lookup: (walk: Walk) =>
          Effect.flatMap(
            accounts.get(walk.userId, walk.account),
            (account) => membersOf(walk.userId, account, walk.list)
          )
      })

      const list = Effect.fn("PeopleLists.list")(function*(userId: UserId, list: SmartList, query: {
        readonly account: AccountId
        readonly pageSize?: number | undefined
        readonly pageToken?: string | undefined
      }) {
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE
        const now = (yield* DateTime.now).epochMilliseconds
        const account = yield* accounts.get(userId, query.account)
        const needs = needsOf(list)
        const walk = new Walk({ userId, account: account.id, list })
        // Page 1 always reads afresh: opening a list shows what the captures hold now.
        const members = cursor === undefined
          ? yield* Effect.tap(membersOf(userId, account, list), (found) => Cache.set(walks, walk, found))
          : yield* Cache.get(walks, walk)

        // The next page starts after the cursor's place in the order, so it holds when that person has left the list.
        const after = cursor === undefined ? undefined : yield* placeOf(cursor)
        const rest = after === undefined ? members : members.filter((member) => listOrder(member, after) > 0)
        const shown = rest.slice(0, size).map((member) => member.xUserId)

        // The page's people: their profiles, standings and posts read, side by side. Posts read are shown for every
        // list: for the page's people only, when the list's rule didn't need them all.
        const { profiles, reading, standings } = yield* Effect.all(
          {
            profiles: shown.length === 0 ? Effect.succeed([]) : db.select({
              xUserId: people.xUserId,
              profile: people.profile
            }).from(people).where(and(eq(people.userId, userId), inArray(people.xUserId, shown))).pipe(Effect.orDie),
            standings: memory.standings(userId, shown, account.id),
            reading: needs.read || shown.length === 0
              ? Effect.succeed(rest.map((member) => ({ xUserId: member.xUserId, read: member.signals.read })))
              : readsOf(
                userId,
                account.id,
                DateTime.subtractDuration(DateTime.makeUnsafe(now), Duration.days(RECENT_DAYS)),
                shown
              ).pipe(Effect.orDie)
          },
          { concurrency: "unbounded" }
        )
        const profileOf = new Map(profiles.map((row) => [row.xUserId, row.profile]))
        const readOf = new Map(reading.map((row) => [row.xUserId, row.read]))

        return pageOf(
          rest,
          size,
          (member) => ({ at: member.at, key: `${member.followers}:${member.xUserId}` }),
          (page) =>
            page.flatMap(({ signals, xUserId }) => {
              const profile = profileOf.get(xUserId)
              return profile === undefined ? [] : [
                new ListedPerson({
                  profile,
                  follows: signals.follows,
                  followedBy: signals.followedBy,
                  fromThem: signals.fromThem.recent,
                  fromAccount: signals.fromAccount.recent,
                  read: readOf.get(xUserId) ?? 0,
                  lastInteractionAt: signals.lastInteractionAt === null
                    ? null
                    : DateTime.makeUnsafe(signals.lastInteractionAt),
                  standing: standings.get(xUserId) ?? { circle: null, reply: null }
                })
              ]
            })
        )
      })

      const counts = Effect.fn("PeopleLists.counts")(function*(userId: UserId, accountId: AccountId) {
        const everyone = yield* signals(userId, accountId)
        return listCounts(everyone.values(), (yield* DateTime.now).epochMilliseconds)
      })

      const listsOfPerson = Effect.fn("PeopleLists.listsOf")(
        function*(userId: UserId, account: AccountId, xUserId: XUserId) {
          const found = (yield* signals(userId, account, xUserId)).get(xUserId)
          return found === undefined ? [] : listsOf(found, (yield* DateTime.now).epochMilliseconds)
        }
      )

      return PeopleLists.of({
        signals: (userId, account) => signals(userId, account),
        list,
        counts,
        listsOf: listsOfPerson
      })
    })
  )
}
