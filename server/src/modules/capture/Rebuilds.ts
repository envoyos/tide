import {
  Rebuild,
  type RebuildReport,
  type RebuildSelection,
  type RestoreReport
} from "@envoyos/tide-domain/capture/Rebuild"
import { Conflict } from "@envoyos/tide-domain/Errors"
import { type DeviceId, RebuildId, type UserId } from "@envoyos/tide-domain/Ids"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import { and, asc, count, desc, eq, gt, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { typeid } from "typeid-js"

import { Database } from "../../platform/db/Database.ts"
import { isUniqueViolation } from "../../platform/db/DatabaseError.ts"
import { Intents, reference } from "../../roles/Intents.ts"
import { CaptureParsing } from "./CaptureParsing.ts"
import { CaptureRestore } from "./CaptureRestore.ts"
import { captures, rebuilds } from "./tables.ts"

/** Settings lists this many rebuilds. */
const HISTORY = 20

/** A running run whose last slice is older than this stopped: the next start takes its place. */
const STALL = Duration.hours(1)

/**
 * A dry run reads at most this many captures unless told otherwise.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const DRY_RUN_SAMPLE = 20

type Row = typeof rebuilds.$inferSelect

const toRebuild = (row: Row) =>
  new Rebuild({
    id: row.id,
    kind: row.kind,
    dryRun: row.dryRun,
    status: row.status,
    selection: row.selection,
    total: row.total,
    done: row.done,
    failed: row.failed,
    parserVersion: row.parserVersion,
    report: row.report,
    restore: row.restore,
    error: row.error,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt
  })

/**
 * `count` captures spread evenly over `ids` (in their order), all of them when there are no more: a dry run's sample
 * sees old and new captures alike.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const sampleOf = <A>(ids: ReadonlyArray<A>, count: number): ReadonlyArray<A> => {
  if (ids.length <= count) return ids
  if (count <= 0) return []
  const step = ids.length / count
  return Array.from({ length: count }, (_, index) => ids[Math.floor(index * step)]!)
}

// The user's captures `selection` picks among those received by `startedAt`: a rebuild leaves later arrivals, which
// the current parser reads anyway.
const selected = (userId: UserId, selection: RebuildSelection, startedAt: DateTime.Utc) =>
  and(
    eq(captures.userId, userId),
    selection.to !== null && DateTime.isLessThanOrEqualTo(selection.to, startedAt)
      ? lt(captures.receivedAt, selection.to)
      : lte(captures.receivedAt, startedAt),
    selection.from === null ? undefined : gte(captures.receivedAt, selection.from),
    selection.belowVersion === null
      ? undefined
      : or(isNull(captures.parserVersion), lt(captures.parserVersion, selection.belowVersion)),
    selection.statuses.length === 0 ? undefined : inArray(captures.status, [...selection.statuses])
  )

const ALL: RebuildSelection = { from: null, to: null, belowVersion: null, statuses: [] }

/**
 * Runs over a user's stored captures, one at a time per user. A rebuild selects captures (by when they arrived, the
 * parser version that last read them, their status) and reads them again with the current parser a slice at a time
 * (`RebuildCaptures`), paging the selection by arrival so each slice reads only its own captures, and carrying on from
 * the last slice after a restart. A dry run reads a sample of the selection in transactions it rolls back and reports
 * what would change. A restore makes the user's `captures` rows again from the batches in storage after a database
 * reset (`CaptureRestore`). Starting one while another runs is `Conflict { rebuildRunning }`; a run that made no
 * progress for an hour is marked failed by the next start. Each user's runs are their own.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Rebuilds extends Context.Service<Rebuilds, {
  /** A new rebuild of the captures `selection` picks (a dry run reads `sample` of them), queued atomically. */
  readonly create: (
    userId: UserId,
    selection: RebuildSelection,
    options: { readonly dryRun: boolean; readonly sample?: number | undefined }
  ) => Effect.Effect<Rebuild, Conflict>
  /** A new restore from storage, queued atomically; `deviceId` names the device for batches that don't name theirs. */
  readonly restore: (userId: UserId, deviceId: DeviceId | null) => Effect.Effect<Rebuild, Conflict>
  /** Reads the next `count` of the rebuild's captures after its `start`th, `pause` apart, and records the progress. */
  readonly runSlice: (
    userId: UserId,
    id: RebuildId,
    start: number,
    count: number,
    pause: Duration.Duration
  ) => Effect.Effect<void>
  /** A dry run's reading of its sample, rolled back, its report kept on the rebuild. */
  readonly dryRun: (userId: UserId, id: RebuildId) => Effect.Effect<void>
  /** A restore's run: the rows made again, its report or why it stopped kept on it. */
  readonly runRestore: (userId: UserId, id: RebuildId) => Effect.Effect<void>
  readonly get: (userId: UserId, id: RebuildId) => Effect.Effect<Rebuild | undefined>
  /** The user's latest rebuilds, newest first. */
  readonly list: (userId: UserId) => Effect.Effect<ReadonlyArray<Rebuild>>
}>()("@envoyos/tide-server/Rebuilds") {
  static readonly layer = Layer.effect(
    Rebuilds,
    Effect.gen(function*() {
      const db = yield* Database
      const queue = yield* Intents
      const parsing = yield* CaptureParsing
      const restorer = yield* CaptureRestore
      const owned = (userId: UserId, id: RebuildId) => and(eq(rebuilds.userId, userId), eq(rebuilds.id, id))
      const running = (userId: UserId) => and(eq(rebuilds.userId, userId), eq(rebuilds.status, "running"))
      const rowOf = (userId: UserId, id: RebuildId) =>
        db.select().from(rebuilds).where(owned(userId, id)).pipe(Effect.map((rows) => rows[0]), Effect.orDie)

      const start = Effect.fnUntraced(function*(
        userId: UserId,
        run: Pick<Row, "kind" | "dryRun" | "selection" | "sample" | "total" | "deviceId" | "startedAt">
      ) {
        const now = run.startedAt
        return yield* db.transaction(Effect.fnUntraced(function*(tx) {
          // A run that stopped moving (its job gave up) no longer holds the user's one running slot.
          yield* tx.update(rebuilds).set({
            status: "failed",
            error: "Stopped making progress.",
            updatedAt: now,
            finishedAt: now
          }).where(and(running(userId), lt(rebuilds.updatedAt, DateTime.subtractDuration(now, STALL))))
          const [row] = yield* tx.insert(rebuilds).values({
            ...run,
            userId,
            id: RebuildId.make(typeid("rebuild").toString()),
            status: "running",
            cursorReceivedAt: null,
            cursorId: null,
            done: 0,
            failed: 0,
            parserVersion: PARSER_VERSION,
            report: null,
            restore: null,
            error: null,
            updatedAt: now,
            finishedAt: null
          }).returning()
          yield* run.kind === "restore"
            ? queue(userId, "capture.restore", { rebuild: reference(row!.id) })
            : queue(userId, "capture.rebuild", { rebuild: reference(row!.id), start: 0 })
          return toRebuild(row!)
        })).pipe(
          // Two starts at once meet on the running index.
          Effect.catchIf(
            isUniqueViolation("rebuilds_user_running_idx"),
            () =>
              db.select({ id: rebuilds.id }).from(rebuilds).where(running(userId)).pipe(
                Effect.orDie,
                Effect.flatMap(([busy]) =>
                  Effect.fail(new Conflict({ reason: "rebuildRunning", existingId: busy?.id }))
                )
              ),
            Effect.die
          )
        )
      })

      const create = Effect.fn("Rebuilds.create")(function*(
        userId: UserId,
        selection: RebuildSelection,
        options: { readonly dryRun: boolean; readonly sample?: number | undefined }
      ) {
        const startedAt = yield* DateTime.now
        const where = selected(userId, selection, startedAt)
        if (!options.dryRun) {
          const [{ total } = { total: 0 }] = yield* db.select({ total: count() }).from(captures).where(where)
            .pipe(Effect.orDie)
          return yield* start(userId, {
            kind: "rebuild",
            dryRun: false,
            selection,
            sample: [],
            total,
            deviceId: null,
            startedAt
          })
        }
        // A dry run's sample spreads over the whole selection, so it reads every id once.
        const ids = (yield* db.select({ id: captures.id }).from(captures).where(where)
          .orderBy(asc(captures.receivedAt), asc(captures.id)).pipe(Effect.orDie)).map((row) => row.id)
        const sample = [...sampleOf(ids, options.sample ?? DRY_RUN_SAMPLE)]
        return yield* start(userId, {
          kind: "rebuild",
          dryRun: true,
          selection,
          sample,
          total: sample.length,
          deviceId: null,
          startedAt
        })
      })

      const restore = Effect.fn("Rebuilds.restore")(function*(userId: UserId, deviceId: DeviceId | null) {
        return yield* start(userId, {
          kind: "restore",
          dryRun: false,
          selection: ALL,
          sample: [],
          total: 0,
          deviceId,
          startedAt: yield* DateTime.now
        })
      })

      const runSlice = Effect.fn("Rebuilds.runSlice")(function*(
        userId: UserId,
        id: RebuildId,
        start: number,
        count: number,
        pause: Duration.Duration
      ) {
        const row = yield* rowOf(userId, id)
        if (row === undefined || row.kind !== "rebuild" || row.dryRun) return
        if (row.done !== start || row.status !== "running") return
        // The next page after the last capture read, by arrival: a slice reads its own captures, never the whole
        // selection again. The `gte` bounds the index scan; the `or` alone would scan from the first capture.
        const cursor = row.cursorReceivedAt === null || row.cursorId === null
          ? undefined
          : and(
            gte(captures.receivedAt, row.cursorReceivedAt),
            or(
              gt(captures.receivedAt, row.cursorReceivedAt),
              and(eq(captures.receivedAt, row.cursorReceivedAt), gt(captures.id, row.cursorId))
            )
          )
        const slice = yield* db.select({ id: captures.id, receivedAt: captures.receivedAt }).from(captures)
          .where(and(selected(userId, row.selection, row.startedAt), cursor))
          .orderBy(asc(captures.receivedAt), asc(captures.id)).limit(count).pipe(Effect.orDie)
        let failed = 0
        for (const [index, capture] of slice.entries()) {
          if (index > 0 && Duration.isGreaterThan(pause, Duration.zero)) yield* Effect.sleep(pause)
          const outcome = yield* parsing.parse(userId, capture.id)
          if (outcome?.status === "failed") failed += 1
        }

        // Commit progress and its continuation together. A concurrent replay cannot count failures twice.
        const done = start + slice.length
        const last = slice.length < count
        const next = slice.at(-1)
        const now = yield* DateTime.now
        yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const changed = yield* tx.update(rebuilds).set({
            done,
            failed: sql`${rebuilds.failed} + ${failed}`,
            ...(next === undefined ? {} : { cursorReceivedAt: next.receivedAt, cursorId: next.id }),
            updatedAt: now,
            ...(last ? { status: "done" as const, finishedAt: now } : {})
          }).where(and(owned(userId, id), eq(rebuilds.status, "running"), eq(rebuilds.done, start))).returning({
            id: rebuilds.id
          })
          if (!last && changed.length) yield* queue(userId, "capture.rebuild", { rebuild: reference(id), start: done })
        })).pipe(Effect.orDie)
      })

      const dryRun = Effect.fn("Rebuilds.dryRun")(function*(userId: UserId, id: RebuildId) {
        const row = yield* rowOf(userId, id)
        if (row === undefined || row.kind !== "rebuild" || row.status !== "running") return
        const report: { -readonly [K in keyof RebuildReport]: RebuildReport[K] } = {
          sampled: 0,
          failuresBefore: 0,
          failuresAfter: 0,
          tables: {}
        }
        const tables: Record<string, { added: number; changed: number }> = {}
        for (const captureId of row.sample) {
          const diff = yield* parsing.preview(userId, captureId)
          if (diff === undefined) continue
          report.sampled += 1
          report.failuresBefore += diff.failuresBefore
          report.failuresAfter += diff.failuresAfter
          for (const [name, change] of Object.entries(diff.tables)) {
            const sum = tables[name] ?? { added: 0, changed: 0 }
            sum.added += change.added
            sum.changed += change.changed
            tables[name] = sum
          }
        }
        report.tables = tables
        const now = yield* DateTime.now
        yield* db.update(rebuilds).set({
          report,
          done: report.sampled,
          status: "done",
          updatedAt: now,
          finishedAt: now
        }).where(and(owned(userId, id), eq(rebuilds.status, "running"))).pipe(Effect.orDie)
      })

      const runRestore = Effect.fn("Rebuilds.runRestore")(function*(userId: UserId, id: RebuildId) {
        const row = yield* rowOf(userId, id)
        if (row === undefined || row.kind !== "restore" || row.status !== "running") return
        const outcome = yield* restorer.restore({
          userId,
          deviceId: row.deviceId ?? undefined,
          dryRun: false
        }).pipe(Effect.result)
        const now = yield* DateTime.now
        const finished = { updatedAt: now, finishedAt: now }
        if (outcome._tag === "Failure") {
          const { batches } = outcome.failure
          yield* db.update(rebuilds).set({
            ...finished,
            status: "failed",
            error: `${batches} stored ${batches === 1 ? "batch doesn't" : "batches don't"} name the device that sent ${
              batches === 1 ? "it" : "them"
            }. Choose a device and restore again.`
          }).where(and(owned(userId, id), eq(rebuilds.status, "running"))).pipe(Effect.orDie)
          return
        }
        const { broken, ...counts } = outcome.success
        if (broken.length > 0) yield* Effect.logWarning("Stored batches a restore couldn't read", { userId, broken })
        const report: RestoreReport = { ...counts, broken: broken.length }
        yield* db.update(rebuilds).set({
          ...finished,
          status: "done",
          restore: report,
          total: report.objects,
          done: report.present + report.restored
        }).where(and(owned(userId, id), eq(rebuilds.status, "running"))).pipe(Effect.orDie)
      })

      const get = Effect.fn("Rebuilds.get")(function*(userId: UserId, id: RebuildId) {
        const row = yield* rowOf(userId, id)
        return row === undefined ? undefined : toRebuild(row)
      })

      const list = Effect.fn("Rebuilds.list")(function*(userId: UserId) {
        const rows = yield* db.select().from(rebuilds).where(eq(rebuilds.userId, userId))
          .orderBy(desc(rebuilds.startedAt)).limit(HISTORY).pipe(Effect.orDie)
        return rows.map(toRebuild)
      })

      return Rebuilds.of({ create, restore, runSlice, dryRun, runRestore, get, list })
    })
  )
}
