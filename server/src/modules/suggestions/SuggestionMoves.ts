// One change to a suggestion, as `Suggestions` and `Posting` both make it: in a transaction holding the suggestion's
// row, the lifecycle checked, the row changed, the event kept, pending reminders cancelled unless it is scheduled; the
// user's open tabs told after the commit. Reopening a reply whose post another open suggestion holds is a `Conflict`.
import { Conflict, NotFound } from "@envoyos/tide-domain/Errors"
import { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { AccountId, SuggestionId, UserId } from "@envoyos/tide-domain/Ids"
import type { Origin } from "@envoyos/tide-domain/Origin"
import type { SuggestionEventData } from "@envoyos/tide-domain/suggestions/Events"
import { canMove, OpenStatus, type SuggestionStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { and, eq, inArray } from "drizzle-orm"
import { EffectDrizzleQueryError } from "drizzle-orm/effect-core"
import * as Cause from "effect/Cause"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as SqlError from "effect/sql/SqlError"
import { typeid } from "typeid-js"
import { Database, type Transaction } from "../../platform/db/Database.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { reminders } from "../plan/tables.ts"
import { type Row, toSuggestion } from "./SuggestionRows.ts"
import { suggestionEvents, suggestions } from "./tables.ts"

/**
 * The suggestion `id` of `userId`'s, as a `where`.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const owned = (userId: UserId, id: string) =>
  and(eq(suggestions.userId, userId as `user_${string}`), eq(suggestions.id, id as `suggestion_${string}`))

/**
 * Appends one event to a suggestion's log.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const record = (
  tx: Transaction,
  userId: UserId,
  suggestionId: string,
  by: Origin,
  data: SuggestionEventData,
  at: DateTime.Utc
) =>
  tx.insert(suggestionEvents).values({
    userId: userId as `user_${string}`,
    id: typeid("sevent").toString() as `sevent_${string}`,
    suggestionId: suggestionId as `suggestion_${string}`,
    at,
    by,
    kind: data.kind,
    data
  })

/**
 * Cancels a suggestion's pending reminders.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const cancelReminders = (tx: Transaction, userId: UserId, id: string) =>
  tx.update(reminders).set({ status: "cancelled" }).where(and(
    eq(reminders.userId, userId as `user_${string}`),
    eq(reminders.suggestionId, id as `suggestion_${string}`),
    eq(reminders.status, "pending")
  ))

/**
 * One move: where it goes from a row, and what else it checks, changes, records and does.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Step<E> {
  readonly to: (row: Row) => SuggestionStatus
  /** Whether the row's status allows the move; `canMove` when left out. */
  readonly allowed?: (row: Row) => boolean
  /** Why the move can't be made from this row beyond its status, checked after the status. */
  readonly refuse?: (row: Row, now: DateTime.Utc) => E | undefined
  readonly changes?: (row: Row, now: DateTime.Utc) => Partial<Row>
  /** The event to keep, from the row before and after; none when the move changed nothing worth one. */
  readonly event: (before: Row, after: Row) => SuggestionEventData | undefined
  readonly after?: (tx: Transaction, row: Row, now: DateTime.Utc) => Effect.Effect<void, unknown>
}

/**
 * Whether a write failed because another suggestion is already open for the same account and post. The partial unique
 * index refuses it; Drizzle wraps the client's failure in a `Cause`.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const isOpenTargetTaken = (error: unknown) => {
  if (!(error instanceof EffectDrizzleQueryError) || !Cause.isCause(error.cause)) return false
  const failure = Cause.squash(error.cause)
  return SqlError.isSqlError(failure) && failure.reason._tag === "UniqueViolation" &&
    failure.reason.constraint === "suggestions_user_account_open_target_idx"
}

const isRefusal = (error: unknown): error is NotFound | Conflict =>
  error instanceof NotFound || error instanceof Conflict

/**
 * The `move` both services use, on the app's database and live events.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const SuggestionMoves = Effect.gen(function*() {
  const db = yield* Database
  const live = yield* LiveEvents

  /** Tells the user's open tabs a suggestion changed, and returns it as it stands. */
  const changed = Effect.fnUntraced(function*(userId: UserId, row: Row) {
    yield* live.publish(
      userId,
      LiveEvent.cases.SuggestionChanged.make({
        accountId: row.accountId as AccountId,
        suggestionId: row.id as SuggestionId,
        status: row.status
      })
    )
    return toSuggestion(row)
  })

  /** The suggestion already open for an account and post, as the `Conflict` to return; none when there is none. */
  const openTarget = Effect.fnUntraced(function*(userId: UserId, accountId: AccountId, targetPostId: string) {
    const [open] = yield* db.select({ id: suggestions.id }).from(suggestions).where(and(
      eq(suggestions.userId, userId as `user_${string}`),
      eq(suggestions.accountId, accountId as `account_${string}`),
      eq(suggestions.targetPostId, targetPostId),
      inArray(suggestions.status, [...OpenStatus.literals]),
      inArray(suggestions.kind, ["reply", "mentionReply", "quote"])
    )).pipe(Effect.orDie)
    return open === undefined ? undefined : new Conflict({ reason: "openTarget", existingId: open.id })
  })

  /** Why reopening `id` was refused by the open-target index: the suggestion that holds its post now. */
  const takenTarget = Effect.fnUntraced(function*(userId: UserId, id: SuggestionId, error: unknown) {
    const [row] = yield* db.select({ accountId: suggestions.accountId, targetPostId: suggestions.targetPostId })
      .from(suggestions).where(owned(userId, id)).pipe(Effect.orDie)
    const taken = row === undefined || row.targetPostId === null
      ? undefined
      : yield* openTarget(userId, row.accountId as AccountId, row.targetPostId)
    // The holder closed again before the lookup: nothing to point at, so the failure stays unexpected.
    if (taken === undefined) return yield* Effect.die(error)
    return yield* Effect.fail(taken)
  })

  const move = Effect.fnUntraced(function*<E = never>(userId: UserId, by: Origin, id: SuggestionId, step: Step<E>) {
    const now = yield* DateTime.now
    const moved = yield* db.transaction(Effect.fnUntraced(function*(tx) {
      const [current] = yield* tx.select().from(suggestions).where(owned(userId, id)).for("update")
      if (current === undefined) return yield* new NotFound({ resource: "suggestion", id })
      const to = step.to(current)
      if (!(step.allowed?.(current) ?? canMove(current.status, to))) {
        return yield* new Conflict({ reason: "statusNotAllowed" })
      }
      const refused = step.refuse?.(current, now)
      if (refused !== undefined) return { refused } as const

      const changes = step.changes?.(current, now) ?? {}
      const [next] = yield* tx.update(suggestions).set({ ...changes, status: to, updatedAt: now })
        .where(owned(userId, id)).returning()
      const event = step.event(current, next!)
      if (event !== undefined) yield* record(tx, userId, id, by, event, now)
      if (to !== "scheduled") yield* cancelReminders(tx, userId, id)
      if (step.after !== undefined) yield* step.after(tx, next!, now)
      return { row: next! } as const
    })).pipe(
      Effect.catch((error) =>
        isRefusal(error)
          ? Effect.fail(error)
          : isOpenTargetTaken(error)
          ? takenTarget(userId, id, error)
          : Effect.die(error)
      )
    )
    if ("refused" in moved) return yield* Effect.fail(moved.refused)
    return yield* changed(userId, moved.row)
  })

  return { move, changed, openTarget } as const
})
