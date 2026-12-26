// One change to an entry, as `Memory` and `MemoryDecisions` both make it: in a transaction holding the owner's lock
// and the entry's row, the change decided, the row written with its event; the user's open tabs told after the commit.
import { Conflict, Forbidden, InvalidRequest, NotEnoughSignals, NotFound } from "@envoyos/tide-domain/Errors"
import { MemoryEventId, type MemoryId, type UserId } from "@envoyos/tide-domain/Ids"
import type { MemoryEventData } from "@envoyos/tide-domain/memory/Events"
import { isSingleValued } from "@envoyos/tide-domain/memory/Memory"
import type { Origin } from "@envoyos/tide-domain/Origin"
import { and, eq, isNull, ne, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { typeid } from "typeid-js"
import { Database, type Transaction } from "../../platform/db/Database.ts"
import { isUniqueViolation } from "../../platform/db/DatabaseError.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { type Row, toEntry } from "./MemoryRows.ts"
import { memory, memoryEvents } from "./tables.ts"

// Two writers making the same brief field active at once: the unique index refuses the second, which retries.
const isFieldTaken = isUniqueViolation("memory_user_brief_active_idx")

type Refusal = NotFound | Conflict | InvalidRequest | NotEnoughSignals | Forbidden

const isRefusal = (error: unknown): error is Refusal =>
  error instanceof NotFound || error instanceof Conflict || error instanceof InvalidRequest ||
  error instanceof NotEnoughSignals || error instanceof Forbidden

/**
 * The entry `id` of `userId`'s, as a `where`.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const owned = (userId: UserId, id: MemoryId) => and(eq(memory.userId, userId), eq(memory.id, id))

/**
 * Appends one event to an entry's log.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const record = (
  tx: Transaction,
  userId: UserId,
  memoryId: MemoryId,
  by: Origin,
  data: MemoryEventData,
  at: DateTime.Utc
) =>
  tx.insert(memoryEvents).values({
    userId,
    id: MemoryEventId.make(typeid("mevent").toString()),
    memoryId,
    at,
    by,
    kind: data.kind,
    data
  })

/**
 * Take the owner lock before any row lock. A promotion and a superseding write can touch the same rows in opposite
 * orders.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const lockMemory = (tx: Transaction, userId: UserId) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"memory:" + userId}, 0))`)

/**
 * Before `entry` becomes active: the other active entry of its single-valued field and target, and the entry it
 * supersedes, retired as replaced by it. `undefined`, with nothing retired, when an agent would replace what the owner
 * wrote.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const activate = Effect.fnUntraced(function*(
  tx: Transaction,
  userId: UserId,
  entry: Pick<
    Row,
    "id" | "scope" | "field" | "accountId" | "xUserId" | "supersedes"
  >,
  by: Origin,
  now: DateTime.Utc
) {
  const replaced = new Map<MemoryId, Origin>()

  if (isSingleValued(entry.field)) {
    const rows = yield* tx.select({ id: memory.id, author: memory.author }).from(memory).where(and(
      eq(memory.userId, userId),
      eq(memory.status, "active"),
      eq(memory.scope, entry.scope),
      eq(memory.field, entry.field!),
      ne(memory.id, entry.id),
      entry.accountId === null ? isNull(memory.accountId) : eq(memory.accountId, entry.accountId),
      entry.scope !== "person"
        ? undefined
        : entry.xUserId === null
        ? isNull(memory.xUserId)
        : eq(memory.xUserId, entry.xUserId)
    )).for("update")
    for (const row of rows) replaced.set(row.id, row.author)
  }
  if (entry.supersedes !== null) {
    const [old] = yield* tx.select({ status: memory.status, author: memory.author }).from(memory).where(
      owned(userId, entry.supersedes)
    ).for("update")
    if (old?.status === "active") replaced.set(entry.supersedes, old.author)
  }
  if (by.kind !== "owner" && [...replaced.values()].some((author) => author.kind === "owner")) return undefined

  for (const id of replaced.keys()) {
    yield* tx.update(memory).set({ status: "retired", decidedAt: now, updatedAt: now }).where(owned(userId, id))
    yield* record(
      tx,
      userId,
      id,
      by,
      { kind: "retired", why: "replaced", supersededBy: entry.id },
      now
    )
  }
  return [...replaced.keys()]
})

/**
 * An entry made active again keeps no expiry already past: the next sweep would retire it within the hour.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const liveExpiry = (row: Pick<Row, "expiresAt">, now: DateTime.Utc) =>
  row.expiresAt !== null && !DateTime.isGreaterThan(row.expiresAt, now) ? { expiresAt: null } : {}

/**
 * A transaction's refusals as they are, a brief field taken meanwhile as a `Conflict`, and any other failure as a
 * defect.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const settle = <A, E>(effect: Effect.Effect<A, E>): Effect.Effect<A, Extract<E, Refusal> | Conflict> =>
  Effect.catch(effect, (error): Effect.Effect<never, Extract<E, Refusal> | Conflict> =>
    isRefusal(error)
      ? Effect.fail(error as Extract<E, Refusal>)
      : isFieldTaken(error)
      ? Effect.fail(new Conflict({ reason: "fieldTaken" }))
      : Effect.die(error))

/**
 * The `change` both use, on the app's database and live events: `step` decides it (or refuses, or returns nothing to
 * leave the row as it is), then the row and its event are written together.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const MemoryMoves = Effect.gen(function*() {
  const db = yield* Database
  const live = yield* LiveEvents

  const change = Effect.fnUntraced(function*<E>(
    userId: UserId,
    by: Origin,
    id: MemoryId,
    step: (tx: Transaction, row: Row, now: DateTime.Utc) => Effect.Effect<
      | {
        readonly set: Partial<Row>
        readonly event: MemoryEventData
      }
      | undefined,
      E
    >
  ) {
    const now = yield* DateTime.now
    const changed = yield* settle(db.transaction(Effect.fnUntraced(function*(tx) {
      yield* lockMemory(tx, userId)
      const [current] = yield* tx.select().from(memory).where(owned(userId, id)).for("update")
      if (current === undefined) return yield* new NotFound({ resource: "memory", id })
      const decided = yield* step(tx, current, now)
      if (decided === undefined) return { row: current, moved: false }
      const [next] = yield* tx.update(memory).set({ ...decided.set, updatedAt: now }).where(owned(userId, id))
        .returning()
      yield* record(tx, userId, id, by, decided.event, now)
      return { row: next!, moved: true }
    })))
    if (changed.moved) {
      yield* live.publish(userId, "memory.changed")
    }
    return { entry: toEntry(changed.row), moved: changed.moved }
  })

  return { change } as const
})
