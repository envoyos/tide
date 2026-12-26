import type { Account } from "@envoyos/tide-domain/accounts/Account"
import type { SmartListCounts } from "@envoyos/tide-domain/api/PeopleApi"
import { InvalidRequest, type NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId, XUserId } from "@envoyos/tide-domain/Ids"
import { ListedPerson } from "@envoyos/tide-domain/people/Person"
import { isInList, listCounts, listsOf, type SmartList } from "@envoyos/tide-domain/people/SmartLists"
import { and, eq, inArray } from "drizzle-orm"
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
import { MemoryReads } from "../memory/MemoryReads.ts"
import { peopleSignals, RECENT_DAYS, type Signals } from "./PeopleSignals.ts"
import { people } from "./tables.ts"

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
      const { read, readsOf } = yield* peopleSignals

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
