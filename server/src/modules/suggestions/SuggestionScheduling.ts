// Giving a suggestion a time and taking it back, as `Suggestions` offers it: the reminder armed, and advice when the
// time sits close to the account's other posts.
import { Scheduled } from "@envoyos/tide-domain/api/SuggestionsApi"
import { ReminderId, type SuggestionId, type UserId } from "@envoyos/tide-domain/Ids"
import type { Origin } from "@envoyos/tide-domain/Origin"
import { scheduleWarnings } from "@envoyos/tide-domain/plan/Timing"
import { isOriginal } from "@envoyos/tide-domain/suggestions/Kinds"
import { expiryWhenScheduled } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { and, eq, gte, lte, ne, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { typeid } from "typeid-js"
import { Database, type Transaction } from "../../platform/db/Database.ts"
import { Intents, reference } from "../../roles/Intents.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { reminders } from "../plan/tables.ts"
import { posts } from "../posts/tables.ts"
import { UserSettings } from "../settings/UserSettings.ts"
import { cancelReminders, SuggestionMoves } from "./SuggestionMoves.ts"
import type { Row } from "./SuggestionRows.ts"
import { suggestions } from "./tables.ts"

/**
 * The scheduling moves, on the app's database and queue.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const SuggestionScheduling = Effect.gen(function*() {
  const db = yield* Database
  const accounts = yield* Accounts
  const settings = yield* UserSettings
  const queue = yield* Intents
  const { move } = yield* SuggestionMoves

  const schedule = Effect.fn("Suggestions.schedule")(
    function*(userId: UserId, by: Origin, id: SuggestionId, at: DateTime.Utc) {
      const reminderId = ReminderId.make(typeid("reminder").toString())
      const clock = yield* settings.get(userId)
      const suggestion = yield* move(userId, by, id, {
        to: () => "scheduled",
        changes: (row) => ({ scheduledAt: at, expiresAt: expiryWhenScheduled(row.expiresAt, at, clock.timeZone) }),
        event: () => ({ kind: "scheduled", at }),
        after: Effect.fnUntraced(function*(tx: Transaction, row: Row, now: DateTime.Utc) {
          yield* cancelReminders(tx, userId, id)
          yield* tx.insert(reminders).values({
            userId,
            id: reminderId,
            suggestionId: id,
            accountId: row.accountId,
            at,
            status: "pending",
            createdAt: now
          })
          yield* queue(userId, "reminder.arm", { reminder: reference(reminderId), wait: 0 })
        })
      })

      // The limits are advice: the account's other originals around then, scheduled or posted, against this one.
      const account = yield* accounts.get(userId, suggestion.accountId).pipe(Effect.orDie)
      const around = {
        from: DateTime.subtractDuration(at, Duration.days(1)),
        to: DateTime.addDuration(at, Duration.days(1))
      }
      const scheduled = yield* db.select({ at: suggestions.scheduledAt, kind: suggestions.kind }).from(suggestions)
        .where(and(
          eq(suggestions.userId, userId),
          eq(suggestions.accountId, suggestion.accountId),
          ne(suggestions.id, id),
          eq(suggestions.status, "scheduled"),
          gte(suggestions.scheduledAt, around.from),
          lte(suggestions.scheduledAt, around.to)
        )).pipe(Effect.orDie)
      const posted = account.xUserId === null ?
        [] :
        yield* db.select({ at: posts.createdAt }).from(posts).where(and(
          eq(posts.userId, userId),
          eq(posts.authorXUserId, account.xUserId),
          sql`${posts.post}->'replyTo' = 'null'::jsonb`,
          gte(posts.createdAt, around.from),
          lte(posts.createdAt, around.to)
        )).pipe(Effect.orDie)
      const times = [
        ...scheduled.flatMap((other) =>
          isOriginal(other.kind) && other.at !== null ? [other.at.epochMilliseconds] : []
        ),
        ...posted.map((post) => post.at.epochMilliseconds)
      ]
      return new Scheduled({
        suggestion,
        warnings: scheduleWarnings(at.epochMilliseconds, times, clock, isOriginal(suggestion.kind))
      })
    }
  )

  const unschedule = Effect.fn("Suggestions.unschedule")((userId: UserId, by: Origin, id: SuggestionId) =>
    move(userId, by, id, {
      to: () => "kept",
      allowed: (row) => row.status === "scheduled",
      changes: () => ({ scheduledAt: null }),
      event: () => ({ kind: "unscheduled" })
    })
  )

  return { schedule, unschedule } as const
})
