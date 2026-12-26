import { MemoryDetail } from "@envoyos/tide-domain/api/MemoryApi"
import { Conflict, Forbidden, InvalidRequest, type NotEnoughSignals, NotFound } from "@envoyos/tide-domain/Errors"
import { type AccountId, MemoryId, type UserId, type XPostId, type XUserId } from "@envoyos/tide-domain/Ids"
import type {
  Evidence,
  MemoryChanges,
  MemoryEntry,
  MemoryField,
  MemoryInput,
  MemoryKind,
  MemoryScope,
  MemoryStatus
} from "@envoyos/tide-domain/memory/Memory"
import { seenAfter, statusOnArrival } from "@envoyos/tide-domain/memory/Promotion"
import type { Origin } from "@envoyos/tide-domain/Origin"
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { fromString, toUUID, typeid } from "typeid-js"
import { Database } from "../../platform/db/Database.ts"
import { before, cursorOf, DEFAULT_PAGE_SIZE, type Page, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { checkEvidence } from "./Evidence.ts"
import { MemoryDecisions } from "./MemoryDecisions.ts"
import { activate, lockMemory, MemoryMoves, owned, record, settle } from "./MemoryMoves.ts"
import { toEntry, toEvent } from "./MemoryRows.ts"
import { memory, memoryEvents } from "./tables.ts"

/**
 * What `list` filters by; statuses default to active and proposed.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface MemoryQuery {
  readonly scope?: MemoryScope | undefined
  readonly account?: AccountId | undefined
  readonly person?: XUserId | undefined
  readonly post?: XPostId | undefined
  readonly kind?: MemoryKind | undefined
  readonly statuses?: ReadonlyArray<MemoryStatus> | undefined
  readonly field?: MemoryField | undefined
  readonly pageSize?: number | undefined
  readonly pageToken?: string | undefined
}

/**
 * Memory: what tide knows about the user, their accounts, people and posts. Entries arrive active or proposed by who
 * wrote them (`statusOnArrival`), are reinforced and contradicted by evidence the user owns, promoted, rejected,
 * edited, retired (or, by an agent on the owner's entry, proposed for retiring) and restored, and every change is
 * kept as an event. A single-valued field (each brief field, a person's reply rule) keeps one active entry: making
 * one active retires the other, and the entry it supersedes, in the same transaction.
 *
 * An agent never changes what the owner wrote. It edits only its own proposals. An entry it writes that would
 * replace an owner's entry arrives proposed, and it cannot promote one (`Forbidden { ownerOnly }`).
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Memory extends Context.Service<Memory, {
  readonly write: (userId: UserId, by: Origin, input: MemoryInput) => Effect.Effect<MemoryEntry, NotFound | Conflict>
  readonly list: (userId: UserId, query: MemoryQuery) => Effect.Effect<Page<MemoryEntry>, NotFound | InvalidRequest>
  readonly get: (userId: UserId, id: MemoryId) => Effect.Effect<MemoryDetail, NotFound>
  readonly edit: (
    userId: UserId,
    by: Origin,
    id: MemoryId,
    changes: MemoryChanges
  ) => Effect.Effect<MemoryEntry, NotFound | Conflict | InvalidRequest | Forbidden>
  readonly reinforce: (
    userId: UserId,
    by: Origin,
    id: MemoryId,
    evidence: ReadonlyArray<Evidence>
  ) => Effect.Effect<MemoryEntry, NotFound | Conflict>
  readonly contradict: (
    userId: UserId,
    by: Origin,
    id: MemoryId,
    evidence: ReadonlyArray<Evidence>
  ) => Effect.Effect<MemoryEntry, NotFound | Conflict>
  readonly promote: (
    userId: UserId,
    by: Origin,
    id: MemoryId
  ) => Effect.Effect<MemoryEntry, NotFound | Conflict | NotEnoughSignals | Forbidden>
  /**
   * Returns a promoted entry to proposals unless it has since changed, and brings back the entries its promotion
   * replaced.
   */
  readonly undoPromotion: (userId: UserId, id: MemoryId) => Effect.Effect<MemoryEntry, NotFound | Conflict>
  /** Rejects a proposal (retiring it), or the retire proposal on an active entry (keeping it). */
  readonly reject: (
    userId: UserId,
    by: Origin,
    id: MemoryId,
    why: string | undefined
  ) => Effect.Effect<MemoryEntry, NotFound | Conflict>
  /** Retires an entry, or proposes retiring it when an agent retires what the owner wrote (`why` required then). */
  readonly retire: (
    userId: UserId,
    by: Origin,
    id: MemoryId,
    why: string | undefined
  ) => Effect.Effect<MemoryEntry, NotFound | Conflict | InvalidRequest>
  readonly restore: (
    userId: UserId,
    by: Origin,
    id: MemoryId
  ) => Effect.Effect<MemoryEntry, NotFound | Conflict | Forbidden>
  /** Retires the user's temporary facts past `expires_at` and proposals untouched for 30 days. Returns how many. */
  readonly expire: (userId: UserId) => Effect.Effect<number>
}>()("@envoyos/tide-server/Memory") {
  static readonly layer = Layer.effect(
    Memory,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const live = yield* LiveEvents
      const { change } = yield* MemoryMoves
      const decisions = yield* MemoryDecisions

      const write = Effect.fn("Memory.write")(function*(userId: UserId, by: Origin, input: MemoryInput) {
        if (input.account !== undefined) yield* accounts.get(userId, input.account)
        if (input.supersedes !== undefined) {
          const [old] = yield* db.select({ id: memory.id }).from(memory).where(owned(userId, input.supersedes)).pipe(
            Effect.orDie
          )
          if (old === undefined) return yield* new NotFound({ resource: "memory", id: input.supersedes })
        }
        yield* checkEvidence(db, userId, input.evidence ?? [])

        const now = yield* DateTime.now
        const arrival = statusOnArrival(by.kind, input.kind, input.source, 1)
        const id = MemoryId.make(typeid("memory").toString())
        const target = {
          id,
          scope: input.scope,
          kind: input.kind,
          field: input.field ?? null,
          accountId: input.account ?? null,
          xUserId: input.person ?? null,
          supersedes: input.supersedes ?? null
        }

        const { row } = yield* settle(db.transaction(Effect.fnUntraced(function*(tx) {
          yield* lockMemory(tx, userId)
          // An agent's entry that would replace the owner's waits for the owner instead.
          const activated = arrival === "active" ? yield* activate(tx, userId, target, by, now) : undefined
          const status = activated === undefined ? "proposed" : "active"
          const [row] = yield* tx.insert(memory).values({
            ...target,
            userId,
            postId: input.post ?? null,
            text: input.text,
            data: input.data ?? null,
            status,
            source: input.source,
            evidence: [
              ...(input.evidence ?? []),
              ...(input.quote === undefined ? [] : [{ type: "message" as const, quote: input.quote }])
            ],
            confidence: input.confidence ?? null,
            seenCount: 1,
            author: by,
            retireProposal: null,
            expiresAt: input.expiresAt ?? null,
            createdAt: now,
            updatedAt: now,
            decidedAt: status === "active" ? now : null
          }).returning()
          yield* record(tx, userId, id, by, { kind: "created", status }, now)
          return { row: row! }
        })))

        yield* live.publish(userId, "memory.changed")
        return toEntry(row)
      })

      const list = Effect.fn("Memory.list")(function*(userId: UserId, query: MemoryQuery) {
        if (query.account !== undefined) yield* accounts.get(userId, query.account)
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE
        const statuses = query.statuses === undefined || query.statuses.length === 0
          ? ["active", "proposed"] as const
          : query.statuses
        const key = sql<string>`${memory.id}::text`

        const rows = yield* db.select().from(memory).where(and(
          eq(memory.userId, userId),
          inArray(memory.status, [...statuses]),
          query.scope === undefined ? undefined : eq(memory.scope, query.scope),
          query.account === undefined ? undefined : eq(memory.accountId, query.account),
          query.person === undefined ? undefined : eq(memory.xUserId, query.person),
          query.post === undefined ? undefined : eq(memory.postId, query.post),
          query.kind === undefined ? undefined : eq(memory.kind, query.kind),
          query.field === undefined ? undefined : eq(memory.field, query.field),
          before(memory.updatedAt, key, cursor)
        )).orderBy(desc(memory.updatedAt), desc(key)).limit(size + 1).pipe(Effect.orDie)

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.updatedAt.epochMilliseconds, key: toUUID(fromString(row.id, "memory")) }),
          (page) => page.map(toEntry)
        )
      })

      const get = Effect.fn("Memory.get")(function*(userId: UserId, id: MemoryId) {
        const [row] = yield* db.select().from(memory).where(owned(userId, id)).pipe(Effect.orDie)
        if (row === undefined) return yield* new NotFound({ resource: "memory", id })
        const events = yield* db.select().from(memoryEvents).where(and(
          eq(memoryEvents.userId, userId),
          eq(memoryEvents.memoryId, id)
        )).orderBy(asc(memoryEvents.at), asc(memoryEvents.id)).pipe(Effect.orDie)
        return new MemoryDetail({ entry: toEntry(row), events: events.map(toEvent) })
      })

      const edit = Effect.fn("Memory.edit")(
        function*(userId: UserId, by: Origin, id: MemoryId, changes: MemoryChanges) {
          const { entry } = yield* change(
            userId,
            by,
            id,
            Effect.fnUntraced(function*(_tx, row) {
              if (row.status === "retired") return yield* new Conflict({ reason: "statusNotAllowed" })
              // An agent edits only its own proposal.
              if (by.kind !== "owner" && (row.author.kind !== by.kind || row.status !== "proposed")) {
                return yield* new Forbidden({ reason: "ownerOnly" })
              }
              if (changes.data !== undefined && changes.data._tag !== row.field) {
                return yield* new InvalidRequest({ field: "data", problem: "invalid" })
              }
              const after = { text: changes.text ?? row.text, data: changes.data ?? row.data }
              return {
                set: { ...after, ...(changes.expiresAt === undefined ? {} : { expiresAt: changes.expiresAt }) },
                event: { kind: "edited" as const, before: { text: row.text, data: row.data }, after }
              }
            })
          )
          return entry
        }
      )

      const signal = (signal: "reinforce" | "contradict") =>
        Effect.fn(`Memory.${signal}`)(
          function*(userId: UserId, by: Origin, id: MemoryId, evidence: ReadonlyArray<Evidence>) {
            yield* checkEvidence(db, userId, evidence)
            const { entry } = yield* change(
              userId,
              by,
              id,
              Effect.fnUntraced(function*(_tx, row) {
                if (row.status === "retired") return yield* new Conflict({ reason: "statusNotAllowed" })
                const seenCount = seenAfter(row.seenCount, signal)
                return {
                  set: { seenCount, evidence: [...row.evidence, ...evidence] },
                  event: {
                    kind: signal === "reinforce" ? "reinforced" as const : "contradicted" as const,
                    evidence,
                    seenCount
                  }
                }
              })
            )
            return entry
          }
        )

      return Memory.of({
        write,
        list,
        get,
        edit,
        reinforce: signal("reinforce"),
        contradict: signal("contradict"),
        ...decisions
      })
    })
  )
}
