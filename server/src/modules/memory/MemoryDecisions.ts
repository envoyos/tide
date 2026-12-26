// What becomes of an entry once written, as `Memory` offers it: promoted (and that undone), rejected, retired,
// restored or expired.
import { Conflict, Forbidden, InvalidRequest, NotEnoughSignals } from "@envoyos/tide-domain/Errors"
import type { MemoryId, UserId } from "@envoyos/tide-domain/Ids"
import { promotion, PROPOSED_TTL, retirement } from "@envoyos/tide-domain/memory/Promotion"
import type { Origin } from "@envoyos/tide-domain/Origin"
import { and, desc, eq, isNotNull, lt, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { activate, liveExpiry, MemoryMoves, owned, record } from "./MemoryMoves.ts"
import { memory, memoryEvents } from "./tables.ts"

const EXPIRY: Origin = { kind: "server", reason: "expiry" }

/**
 * The decisions on an entry, on the app's database and live events.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const MemoryDecisions = Effect.gen(function*() {
  const db = yield* Database
  const { change } = yield* MemoryMoves

  const promote = Effect.fn("Memory.promote")(function*(userId: UserId, by: Origin, id: MemoryId) {
    const { entry } = yield* change(
      userId,
      by,
      id,
      Effect.fnUntraced(function*(tx, row, now) {
        if (row.status !== "proposed") return yield* new Conflict({ reason: "statusNotAllowed" })
        const allowed = promotion(row, by.kind)
        if (allowed._tag === "NotEnoughSignals") {
          return yield* new NotEnoughSignals({ id, seenCount: allowed.seenCount, needed: allowed.needed })
        }
        if (allowed._tag === "OwnerOnly") return yield* new Forbidden({ reason: "ownerOnly" })
        if ((yield* activate(tx, userId, row, by, now)) === undefined) {
          return yield* new Forbidden({ reason: "ownerOnly" })
        }
        return {
          set: { status: "active" as const, decidedAt: now, ...liveExpiry(row, now) },
          event: { kind: "promoted" as const }
        }
      })
    )
    return entry
  })

  const undoPromotion = Effect.fn("Memory.undoPromotion")(function*(userId: UserId, id: MemoryId) {
    const { entry } = yield* change(
      userId,
      { kind: "owner" },
      id,
      Effect.fnUntraced(function*(tx, row, now) {
        const latest = (memoryId: MemoryId) =>
          tx.select({ data: memoryEvents.data }).from(memoryEvents).where(and(
            eq(memoryEvents.userId, row.userId),
            eq(memoryEvents.memoryId, memoryId)
          )).orderBy(desc(memoryEvents.at), desc(memoryEvents.id)).limit(1)
        const [last] = yield* latest(row.id)
        if (row.status !== "active" || last?.data.kind !== "promoted") {
          return yield* new Conflict({ reason: "statusNotAllowed" })
        }

        // The entries the promotion replaced come back, unless they have changed since. The entry steps down first:
        // a brief field's unique index allows one active entry at a time.
        const demoted = { status: "proposed" as const, decidedAt: null }
        yield* tx.update(memory).set(demoted).where(owned(userId, row.id))
        const replaced = yield* tx.selectDistinct({ id: memoryEvents.memoryId }).from(memoryEvents).where(and(
          eq(memoryEvents.userId, row.userId),
          eq(memoryEvents.kind, "retired"),
          sql`${memoryEvents.data}->>'supersededBy' = ${row.id}`
        ))
        for (const { id: replacedId } of replaced) {
          const [old] = yield* tx.select().from(memory).where(owned(userId, replacedId)).for("update")
          const [event] = yield* latest(replacedId)
          const data = event?.data
          if (old?.status !== "retired" || data?.kind !== "retired" || data.supersededBy !== row.id) continue
          yield* tx.update(memory).set({
            status: "active",
            decidedAt: now,
            updatedAt: now,
            ...liveExpiry(old, now)
          })
            .where(owned(userId, replacedId))
          yield* record(tx, userId, replacedId, { kind: "owner" }, { kind: "restored" }, now)
        }
        return { set: demoted, event: { kind: "demoted" as const } }
      })
    )
    return entry
  })

  const reject = Effect.fn("Memory.reject")(
    function*(userId: UserId, by: Origin, id: MemoryId, why: string | undefined) {
      const { entry } = yield* change(
        userId,
        by,
        id,
        Effect.fnUntraced(function*(_tx, row, now) {
          const event = { kind: "rejected" as const, why: why ?? null }
          if (row.status === "proposed") {
            return { set: { status: "retired" as const, decidedAt: now }, event }
          }
          if (row.status === "active" && row.retireProposal !== null) {
            return { set: { retireProposal: null }, event }
          }
          return yield* new Conflict({ reason: "statusNotAllowed" })
        })
      )
      return entry
    }
  )

  const retire = Effect.fn("Memory.retire")(
    function*(userId: UserId, by: Origin, id: MemoryId, why: string | undefined) {
      const { entry } = yield* change(
        userId,
        by,
        id,
        Effect.fnUntraced(function*(_tx, row, now) {
          if (row.status === "retired") return yield* new Conflict({ reason: "statusNotAllowed" })
          if (retirement(row, by.kind) === "retire") {
            return {
              set: { status: "retired" as const, retireProposal: null, decidedAt: now },
              event: { kind: "retired" as const, why: why ?? null, supersededBy: null }
            }
          }
          if (why === undefined) return yield* new InvalidRequest({ field: "why", problem: "missing" })
          return {
            set: { retireProposal: { why, by, at: now } },
            event: { kind: "retireProposed" as const, why }
          }
        })
      )
      return entry
    }
  )

  const restore = Effect.fn("Memory.restore")(function*(userId: UserId, by: Origin, id: MemoryId) {
    if (by.kind !== "owner") return yield* new Forbidden({ reason: "ownerOnly" })
    const { entry } = yield* change(
      userId,
      by,
      id,
      Effect.fnUntraced(function*(tx, row, now) {
        if (row.status !== "retired") return yield* new Conflict({ reason: "statusNotAllowed" })
        if ((yield* activate(tx, userId, row, by, now)) === undefined) {
          return yield* new Forbidden({ reason: "ownerOnly" })
        }
        return {
          set: { status: "active" as const, decidedAt: now, ...liveExpiry(row, now) },
          event: { kind: "restored" as const }
        }
      })
    )
    return entry
  })

  const expire = Effect.fn("Memory.expire")(function*(userId: UserId) {
    const now = yield* DateTime.now
    const untouchedSince = DateTime.subtractDuration(now, PROPOSED_TTL)
    const due = yield* db.select({ id: memory.id }).from(memory).where(and(
      eq(memory.userId, userId),
      sql`(${and(eq(memory.status, "active"), lt(memory.expiresAt, now))}) or (${
        and(eq(memory.status, "proposed"), lt(memory.updatedAt, untouchedSince))
      }) or (${
        and(eq(memory.status, "active"), isNotNull(memory.retireProposal), lt(memory.updatedAt, untouchedSince))
      })`
    )).pipe(Effect.orDie)

    let expired = 0
    for (const { id } of due) {
      const { moved } = yield* change(
        userId,
        EXPIRY,
        id,
        Effect.fnUntraced(function*(_tx, row, at) {
          if (row.status === "active" && row.expiresAt !== null && DateTime.isLessThan(row.expiresAt, at)) {
            return {
              set: { status: "retired" as const, retireProposal: null, decidedAt: at },
              event: { kind: "expired" as const, reason: "expiresAt" as const }
            }
          }
          // Touched meanwhile (reinforced, accepted, edited): no longer due.
          if (!DateTime.isLessThan(row.updatedAt, untouchedSince)) return undefined
          if (row.status === "proposed") {
            return {
              set: { status: "retired" as const, decidedAt: at },
              event: { kind: "expired" as const, reason: "untouched" as const }
            }
          }
          if (row.status === "active" && row.retireProposal !== null) {
            return {
              set: { retireProposal: null },
              event: { kind: "expired" as const, reason: "untouched" as const }
            }
          }
          return undefined
        })
      ).pipe(Effect.orDie)
      if (moved) expired += 1
    }
    return expired
  })

  return { promote, undoPromotion, reject, retire, restore, expire } as const
})
