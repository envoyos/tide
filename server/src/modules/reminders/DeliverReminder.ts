import { schedule } from "@envoyos/runtime/Jobs"
import { ReminderId, type UserId } from "@envoyos/tide-domain/Ids"
import { and, eq } from "drizzle-orm"
import { Clock, DateTime, Effect } from "effect"
import { fromUUID } from "typeid-js"
import { Database } from "../../platform/db/Database.ts"
import { Intents } from "../../roles/Intents.ts"
import { reminders } from "../plan/tables.ts"
import { Reminders } from "./Reminders.ts"

/**
 * A move creates a new reminder ID. Old and repeated wakes have no authority once the row advances.
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const wakeReminder = Effect.fn("Tide.wakeReminder")(
  function*(user: UserId, reminder: string, wait: number, arm: boolean) {
    const db = yield* Database
    const id = ReminderId.make(fromUUID(reminder, "reminder"))
    const pending = and(
      eq(reminders.userId, user as `user_${string}`),
      eq(reminders.id, id as `reminder_${string}`),
      eq(reminders.status, "pending"),
      eq(reminders.waits, wait)
    )
    const [row] = yield* db.select().from(reminders).where(pending)
    if (!row) return
    const at = (row.wakeAt ?? row.at).epochMilliseconds
    const now = yield* Clock.currentTimeMillis
    if (arm && at > now) {
      yield* schedule({
        job: "reminder.deliver",
        version: 1,
        key: "reminder." + reminder + "." + wait,
        input: { reminder, wait },
        at,
        misfire: "catch_up_once",
        expiresAfterMs: 3600000
      })
      return
    }
    if (at > now) return
    if (now - at > 3600000) {
      yield* db.update(reminders).set({ status: "cancelled" }).where(pending)
      return
    }
    // Only an explicit retry signal can arm another timer. An uncertain send needs review.
    const outcome = yield* (yield* Reminders).deliver(user, id).pipe(
      Effect.catchTag("Unavailable", (error) =>
        error.retryAfterSeconds === null ? Effect.fail(error) : Effect.succeed({
          _tag: "Later" as const,
          at: DateTime.makeUnsafe(now + Math.max(1, error.retryAfterSeconds) * 1000)
        }))
    )
    if (outcome._tag !== "Later") return
    const queue = yield* Intents
    yield* db.transaction(Effect.fnUntraced(function*(tx) {
      if (wait >= 5) {
        yield* tx.update(reminders).set({ status: "cancelled" }).where(pending)
        return
      }
      const changed = yield* tx.update(reminders).set({ waits: wait + 1, wakeAt: outcome.at }).where(pending).returning(
        { id: reminders.id }
      )
      if (changed.length) yield* queue(user, "reminder.arm", { reminder, wait: wait + 1 })
    }))
  }
)
