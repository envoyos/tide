import type { UserId } from "@envoyos/tide-domain/Ids"
import { and, eq, lt, sql } from "drizzle-orm"
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { measuredCron } from "../../platform/engine/Measured.ts"
import { browsingSessions, clicks, searches, videoWatches, views } from "../activity/tables.ts"
import { trends } from "../trends/tables.ts"
import { users } from "../users/tables.ts"
import { unknownOperations } from "./tables.ts"

/**
 * How long tide keeps what it parses out of captures and reads only over a recent window, by the time of each row.
 * Trends are read a day back by default and unknown operations a week, so 30 days of each. Browsing pieces (sessions,
 * views, clicks, searches, video watches) feed the activity log, read 30 days back by default, and Library's "read"
 * and "opened" filters, so 90 days. A rebuild from stored captures brings older rows back until the next sweep.
 *
 * Not swept: what the owner's results and people read over months (`post_analytics`, `interactions`, `actions`,
 * `x_notifications`), and the audit log, which isn't derived.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const DERIVED_RETENTION: ReadonlyArray<{
  readonly table: PgTable
  readonly user: AnyPgColumn
  readonly at: AnyPgColumn
  readonly keep: Duration.Duration
}> = [
  { table: trends, user: trends.userId, at: trends.at, keep: Duration.days(30) },
  { table: unknownOperations, user: unknownOperations.userId, at: unknownOperations.seenAt, keep: Duration.days(30) },
  { table: browsingSessions, user: browsingSessions.userId, at: browsingSessions.endedAt, keep: Duration.days(90) },
  { table: views, user: views.userId, at: views.at, keep: Duration.days(90) },
  { table: clicks, user: clicks.userId, at: clicks.at, keep: Duration.days(90) },
  { table: searches, user: searches.userId, at: searches.at, keep: Duration.days(90) },
  { table: videoWatches, user: videoWatches.userId, at: videoWatches.at, keep: Duration.days(90) }
]

// Each delete is short, so a first sweep of a large backlog never holds a long transaction.
const BATCH = 5000

/**
 * Deletes the user's rows past their table's {@link DERIVED_RETENTION}; returns how many.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const sweepDerived = Effect.fn("DerivedRetention.sweep")(function*(userId: UserId) {
  const db = yield* Database
  const now = yield* DateTime.now
  let deleted = 0
  for (const { at, keep, table, user } of DERIVED_RETENTION) {
    const old = and(eq(user, userId), lt(at, DateTime.subtractDuration(now, keep)))
    while (true) {
      const { rowCount } = yield* db.execute(
        sql`delete from ${table} where ctid in (select ctid from ${table} where ${old} limit ${BATCH})`
      ).pipe(Effect.orDie)
      deleted += rowCount
      if (rowCount < BATCH) break
    }
  }
  return deleted
})

/**
 * {@link sweepDerived} for every user, daily at 03:35 UTC.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const DerivedRetentionCron = measuredCron({
  name: "derived.retention",
  cron: "35 3 * * *",
  execute: Effect.gen(function*() {
    const everyone = yield* (yield* Database).select({ id: users.id }).from(users).pipe(Effect.orDie)
    yield* Effect.forEach(everyone, ({ id }) => sweepDerived(id), { discard: true })
  }),
  skipIfOlderThan: Duration.hours(1)
})
