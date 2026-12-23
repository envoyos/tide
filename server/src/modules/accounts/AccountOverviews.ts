import { AccountOverview } from "@envoyos/tide-domain/accounts/Account"
import { type GoalProgress, progressOf } from "@envoyos/tide-domain/accounts/GoalProgress"
import type { NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId } from "@envoyos/tide-domain/Ids"
import { and, asc, desc, eq, gt, gte, inArray, lte, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { actions, views } from "../activity/tables.ts"
import { postAnalytics } from "../analytics/tables.ts"
import { MemoryReads } from "../memory/MemoryReads.ts"
import { people, peopleSnapshots } from "../people/tables.ts"
import { sightings } from "../posts/tables.ts"
import { Accounts } from "./Accounts.ts"
import { accounts as accountsTable } from "./tables.ts"

/**
 * The user's active accounts side by side: followers now and a week ago (from each account's own profile, as the
 * captures showed it), when it was last captured, and when its analytics were; and how an account's follower goal is
 * going.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class AccountOverviews extends Context.Service<AccountOverviews, {
  readonly list: (userId: UserId) => Effect.Effect<ReadonlyArray<AccountOverview>>
  /**
   * The progress of the follower goal in the account's brief, `null` without one. It starts from the followers last
   * captured when the goal was set, or the first captured after.
   */
  readonly goal: (userId: UserId, account: AccountId) => Effect.Effect<GoalProgress | null, NotFound>
}>()("@envoyos/tide-server/AccountOverviews") {
  static readonly layer = Layer.effect(
    AccountOverviews,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const memory = yield* MemoryReads

      const list = Effect.fn("AccountOverviews.list")(function*(userId: UserId) {
        const weekAgo = DateTime.subtractDuration(yield* DateTime.now, Duration.days(7))
        const mine = yield* accounts.list(userId)
        if (mine.length === 0) return []

        // Every account in one query, each of its latest times by its own index; and the week's snapshots in one more.
        const latest = (
          table: typeof sightings | typeof views | typeof actions | typeof postAnalytics,
          at: typeof sightings.servedAt | typeof views.at | typeof actions.at | typeof postAnalytics.capturedAt
        ) =>
          sql`(select max(${at}) from ${table} where ${table.userId} = ${accountsTable.userId} and ${table.accountId} = ${accountsTable.id})`
            .mapWith(at)
        const before = db.select({ at: peopleSnapshots.capturedAt, followers: peopleSnapshots.followers }).from(
          peopleSnapshots
        ).where(and(
          eq(peopleSnapshots.userId, accountsTable.userId),
          eq(peopleSnapshots.xUserId, accountsTable.xUserId),
          lte(peopleSnapshots.capturedAt, weekAgo)
        )).orderBy(desc(peopleSnapshots.capturedAt)).limit(1).as("before")
        const rows = yield* db.select({
          id: accountsTable.id,
          served: latest(sightings, sightings.servedAt),
          read: latest(views, views.at),
          done: latest(actions, actions.at),
          analyticsAt: latest(postAnalytics, postAnalytics.capturedAt),
          profile: people.profile,
          beforeAt: before.at,
          beforeFollowers: before.followers
        }).from(accountsTable).leftJoin(
          people,
          and(eq(people.userId, accountsTable.userId), eq(people.xUserId, accountsTable.xUserId))
        ).leftJoinLateral(before, sql`true`).where(and(
          eq(accountsTable.userId, userId),
          inArray(accountsTable.id, mine.map((account) => account.id))
        )).pipe(Effect.orDie)
        const xUserIds = mine.flatMap((account) => account.xUserId === null ? [] : [account.xUserId])
        const week = xUserIds.length === 0 ? [] : yield* db.select({
          xUserId: peopleSnapshots.xUserId,
          at: peopleSnapshots.capturedAt,
          followers: peopleSnapshots.followers
        }).from(peopleSnapshots).where(and(
          eq(peopleSnapshots.userId, userId),
          inArray(peopleSnapshots.xUserId, xUserIds),
          gt(peopleSnapshots.capturedAt, weekAgo)
        )).orderBy(asc(peopleSnapshots.capturedAt)).pipe(Effect.orDie)

        return mine.map((account) => {
          const row = rows.find((candidate) => candidate.id === account.id)
          const seen = [row?.served, row?.read, row?.done].flatMap((at) => at === null || at === undefined ? [] : [at])
          const own = account.xUserId === null ? null : row?.profile ?? null
          const first = account.xUserId === null || row?.beforeAt == null || row.beforeFollowers == null
            ? []
            : [{ at: row.beforeAt, followers: row.beforeFollowers }]
          return new AccountOverview({
            account,
            followers: own?.followers ?? null,
            followersWeekAgo: first[0]?.followers ?? null,
            lastCaptureAt: seen.length === 0 ? null : seen.reduce((later, at) => DateTime.max(later, at)),
            analyticsAt: row?.analyticsAt ?? null,
            profile: own === null ? null : { name: own.name, avatarUrl: own.avatarUrl, verified: own.verified },
            followerHistory: [
              ...first,
              ...week.flatMap(({ xUserId, ...count }) => xUserId === account.xUserId ? [count] : [])
            ]
          })
        })
      })

      const goal = Effect.fn("AccountOverviews.goal")(function*(userId: UserId, accountId: AccountId) {
        const account = yield* accounts.get(userId, accountId)
        const target = (yield* memory.brief(userId, accountId)).goal
        if (target === null) return null

        const xUserId = account.xUserId
        const [own] = xUserId === null ? [] : yield* db.select({ profile: people.profile }).from(people).where(
          and(eq(people.userId, userId), eq(people.xUserId, xUserId))
        ).pipe(Effect.orDie)
        const snapshot = (at: typeof lte) =>
          xUserId === null ? Effect.succeed([]) : db.select({ followers: peopleSnapshots.followers }).from(
            peopleSnapshots
          ).where(and(
            eq(peopleSnapshots.userId, userId),
            eq(peopleSnapshots.xUserId, xUserId),
            at(peopleSnapshots.capturedAt, target.since)
          )).orderBy(at === lte ? desc(peopleSnapshots.capturedAt) : asc(peopleSnapshots.capturedAt)).limit(1).pipe(
            Effect.orDie
          )
        const [before] = yield* snapshot(lte)
        const [after] = before === undefined ? yield* snapshot(gte) : []
        const startValue = (before ?? after)?.followers ?? null
        const current = own?.profile.followers ?? null

        return {
          goal: { followers: target.followers, by: target.by, since: target.since, startValue },
          current,
          ...progressOf(
            {
              followers: target.followers,
              by: target.by.epochMilliseconds,
              since: target.since.epochMilliseconds,
              startValue
            },
            current,
            (yield* DateTime.now).epochMilliseconds
          )
        }
      })

      return AccountOverviews.of({ list, goal })
    })
  )
}
