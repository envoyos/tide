import { IngestReceipt, MAX_BATCH_RECORDS } from "@envoyos/tide-domain/capture/Capture"
import { CAPTURE_HEALTH_DAYS, CaptureHealth, type OperationHealth } from "@envoyos/tide-domain/capture/CaptureHealth"
import { driftOf } from "@envoyos/tide-domain/capture/Drift"
import { type Conflict, InvalidRequest, type Unavailable } from "@envoyos/tide-domain/Errors"
import { CaptureId, type DeviceId, RequestId, type UserId } from "@envoyos/tide-domain/Ids"
import { captureRule, isBackground } from "@envoyos/tide-x/Operations"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as Stream from "effect/Stream"
import { typeid } from "typeid-js"
import { Database } from "../../platform/db/Database.ts"
import { ObjectStorage } from "../../platform/storage/ObjectStorage.ts"
import { uploadFailure } from "../../platform/storage/StorageError.ts"
import { Intents, reference } from "../../roles/Intents.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { settings } from "../settings/tables.ts"
import { fateOf } from "./BatchRecords.ts"
import { askParse, REDISPATCH_AFTER } from "./CaptureResume.ts"
import { gunzipText, gzipText } from "./Gzip.ts"
import { CLOCK_SKEW_MS } from "./Readings.ts"
import { accountCaptures, captureOperations, captures, unknownOperations } from "./tables.ts"

/**
 * The most a batch may hold once unzipped: a guard against a small upload that unzips into gigabytes.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const MAX_UNZIPPED_BYTES = 64 * 1024 * 1024

const invalid = (field: string, problem: InvalidRequest["problem"] = "invalid") =>
  new InvalidRequest({ field, problem })

/**
 * Uploaded captures: received from the extension and stored in object storage before anything reads them (every
 * record but those tide must refuse, records it can't read yet included), then parsed in the background; parsed again
 * for an account the user adds later, or by a rebuild; kept for the user's capture retention, forever unless they set
 * one.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Captures extends Context.Service<Captures, {
  /**
   * Stores a gzipped `CaptureBatch` from one of the user's devices and starts parsing it. The same batch again is a
   * duplicate, stored once. A batch is refused only when it can't be read as one at all (not gzip, not JSON, no batch
   * id, no records or too many) or unzips past {@link MAX_UNZIPPED_BYTES} (`outOfRange`: send it in smaller batches).
   */
  readonly receive: (
    userId: UserId,
    deviceId: DeviceId,
    upload: Uint8Array
  ) => Effect.Effect<IngestReceipt, InvalidRequest | Conflict | Unavailable>
  /**
   * Asks again for the parse of the user's captures with records of X accounts they hadn't added: called when they add
   * one, inside the transaction that adds it. Each capture is its own `capture.parse` job.
   */
  readonly attributePending: (userId: UserId) => Effect.Effect<void>
  /**
   * How capture is going for each of the user's active accounts over the last week: the last batch, how many arrived,
   * and the operations that failed to parse, most failures first; with the batches that failed outright, parsed in
   * part, held records tide couldn't read or came from an X account the user hasn't added; whether X changed what it
   * sends (each operation's drift, by the current parser), and requests tide doesn't read on pages it does.
   */
  readonly health: (userId: UserId) => Effect.Effect<CaptureHealth>
  /**
   * Asks again for the parse of each of the user's captures still `stored` {@link REDISPATCH_AFTER} after it was last
   * asked for, and of restored ones never asked for, at most 100 a run: run by the `capture.resume` timer each ask arms.
   */
  readonly resume: (userId: UserId) => Effect.Effect<void>
  /** Deletes the captures of users who set a retention, past it, with their stored batches; returns how many. */
  readonly sweep: Effect.Effect<number>
}>()("@envoyos/tide-server/Captures") {
  static readonly layer = Layer.effect(
    Captures,
    Effect.gen(function*() {
      const db = yield* Database
      const storage = yield* ObjectStorage
      const accounts = yield* Accounts
      const queue = yield* Intents

      const receiptOf = (row: typeof captures.$inferSelect, duplicate: boolean) =>
        new IngestReceipt({
          captureId: row.id,
          kept: row.kept,
          dropped: row.dropped,
          refused: row.refused,
          quarantined: row.quarantined,
          duplicate
        })

      const existing = (userId: UserId, batchId: string) =>
        db.select().from(captures).where(
          and(eq(captures.userId, userId), eq(captures.batchId, batchId))
        )
          .pipe(Effect.map((rows) => rows[0]), Effect.orDie)

      const resume = Effect.fn("Captures.resume")(function*(userId: UserId) {
        const now = yield* DateTime.now
        // Least recently asked for first, so captures whose parse keeps dying never hold back newer ones.
        const pending = yield* db.select({ id: captures.id }).from(captures)
          .where(and(
            eq(captures.userId, userId),
            eq(captures.status, "stored"),
            or(
              isNull(captures.dispatchedAt),
              lt(captures.dispatchedAt, DateTime.subtractDuration(now, REDISPATCH_AFTER))
            )
          ))
          .orderBy(sql`${captures.dispatchedAt} ASC NULLS FIRST`).limit(100).pipe(Effect.orDie)

        yield* Effect.forEach(
          pending,
          (row) =>
            db.transaction(Effect.fnUntraced(function*(tx) {
              const [still] = yield* tx.update(captures).set({ dispatchedAt: now }).where(and(
                eq(captures.userId, userId),
                eq(captures.id, row.id),
                eq(captures.status, "stored")
              )).returning({ id: captures.id })
              if (still !== undefined) yield* askParse(queue, userId, row.id, now)
            })).pipe(Effect.orDie),
          { concurrency: 4, discard: true }
        )
      })

      const receive = Effect.fn("Captures.receive")(function*(userId: UserId, deviceId: DeviceId, upload: Uint8Array) {
        const unzipped = yield* gunzipText(upload, MAX_UNZIPPED_BYTES).pipe(
          Effect.catchTag(
            "GzipError",
            (error) => invalid("body", error.reason === "tooLarge" ? "outOfRange" : "invalid")
          )
        )
        const json = Result.try(() => JSON.parse(unzipped) as unknown)
        if (Result.isFailure(json)) return yield* invalid("batch")

        // Only the envelope must read: each record is sorted on its own, so one tide can't read never costs the rest.
        const envelope = json.success
        const batchId = Predicate.hasProperty(envelope, "batchId") ? envelope.batchId : undefined
        const records = Predicate.hasProperty(envelope, "records") ? envelope.records : undefined
        const extension = Predicate.hasProperty(envelope, "extension") && Predicate.isString(envelope.extension)
          ? envelope.extension
          : "unknown"
        if (!Predicate.isString(batchId) || !Schema.is(RequestId)(batchId) || !Array.isArray(records)) {
          return yield* invalid("batch")
        }
        if (records.length === 0) return yield* invalid("batch")
        if (records.length > MAX_BATCH_RECORDS) return yield* invalid("batch", "outOfRange")

        const before = yield* existing(userId, batchId)
        if (before !== undefined) return receiptOf(before, true)

        // What tide keeps: what's on screen and done, responses it parses or will, and records it can't read yet;
        // never what it must refuse.
        const fates = records.map(fateOf)
        const kept = fates.flatMap((fate) =>
          fate._tag === "Kept" ? [fate.record] : fate._tag === "Quarantined" ? [fate.raw] : []
        )
        const count = (tag: string) => fates.filter((fate) => fate._tag === tag).length

        const now = yield* DateTime.now
        const id = CaptureId.make(typeid("capture").toString())
        const storageKey = `users/${userId}/captures/${DateTime.formatIso(now).slice(0, 10)}/${id}.json.gz`
        const sentAt = Predicate.hasProperty(envelope, "sentAt") && Predicate.isNumber(envelope.sentAt)
          ? envelope.sentAt
          : undefined
        // The device and arrival time ride with the records, so `CaptureRestore` can rebuild this row from the bucket.
        // Each record is written on its own as the zip takes it: the batch is never stringified whole.
        const envelopeText = JSON.stringify({
          batchId,
          extension,
          deviceId,
          receivedAt: now.epochMilliseconds,
          ...(sentAt === undefined ? {} : { sentAt })
        })
        const body = yield* gzipText(Stream.concat(
          Stream.make(`${envelopeText.slice(0, -1)},"records":[`),
          Stream.fromIterable(kept, { chunkSize: 16 }).pipe(
            Stream.mapArray((chunk) => [chunk.map((record) => JSON.stringify(record)).join(",")]),
            Stream.intersperse(","),
            Stream.concat(Stream.make("]}"))
          )
        ))
        yield* storage.put(storageKey, { body, contentType: "application/gzip" }).pipe(Effect.catch(uploadFailure))

        // The browser's clock off from tide's: its records' times are moved by the difference when parsed.
        const skewed = sentAt !== undefined && Math.abs(sentAt - now.epochMilliseconds) >= CLOCK_SKEW_MS
        const row = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const [created] = yield* tx.insert(captures).values({
            userId,
            id,
            deviceId,
            batchId,
            extension,
            receivedAt: now,
            kept: kept.length,
            dropped: count("Dropped"),
            refused: count("Refused"),
            quarantined: count("Quarantined"),
            bytes: body.length,
            storageKey,
            status: "stored",
            attributed: false,
            flags: skewed ? ["clockSkew"] : [],
            dispatchedAt: now
          }).onConflictDoNothing().returning().pipe(Effect.orDie)
          if (created) yield* askParse(queue, userId, id, now)
          return created
        })).pipe(Effect.orDie)
        // The same batch arrived twice at once: the other upload stored it.
        if (row === undefined) {
          yield* storage.delete(storageKey).pipe(Effect.orDie)
          const other = yield* existing(userId, batchId)
          return receiptOf(other!, true)
        }

        return receiptOf(row, false)
      })

      const attributePending = Effect.fn("Captures.attributePending")(function*(userId: UserId) {
        const now = yield* DateTime.now
        yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const pending = yield* tx.select({ id: captures.id }).from(captures).where(and(
            eq(captures.userId, userId),
            eq(captures.attributed, false),
            inArray(captures.status, ["parsed", "partial"])
          ))
          // Its parse only: a capture already parsed is never left `stored`, so nothing need resume it.
          for (const { id } of pending) {
            yield* queue(userId, "capture.parse", { capture: reference(id) }, now.epochMilliseconds)
          }
        })).pipe(Effect.orDie)
      })

      const sweep = Effect.gen(function*() {
        const now = yield* DateTime.now
        // Only users who chose a retention: everyone else's captures are kept forever.
        const keeping = yield* db.select({ userId: settings.userId, days: settings.captureRetentionDays })
          .from(settings).where(isNotNull(settings.captureRetentionDays)).pipe(Effect.orDie)
        let deleted = 0
        for (const { days, userId } of keeping) {
          const cutoff = DateTime.subtract(now, { days: days! })
          const old = yield* db.select({ id: captures.id, storageKey: captures.storageKey }).from(captures)
            .where(and(eq(captures.userId, userId), lt(captures.receivedAt, cutoff))).pipe(Effect.orDie)
          for (const capture of old) {
            yield* storage.delete(capture.storageKey).pipe(Effect.orDie)
            yield* db.delete(captures).where(and(eq(captures.userId, userId), eq(captures.id, capture.id)))
              .pipe(Effect.orDie)
          }
          deleted += old.length
        }
        return deleted
      }).pipe(Effect.withSpan("Captures.sweep"))

      const health = Effect.fn("Captures.health")(function*(userId: UserId) {
        const since = DateTime.subtract(yield* DateTime.now, { days: CAPTURE_HEALTH_DAYS })
        const active = yield* accounts.list(userId)
        // Keep the all-time last upload even when the account has been silent for the whole reporting week.
        const last = new Map(
          (yield* db.select().from(accountCaptures).where(eq(accountCaptures.userId, userId)))
            .map((row) => [row.accountId, row.lastReceivedAt])
        )
        const inWindow = and(eq(captures.userId, userId), gte(captures.receivedAt, since))
        const recent = yield* db.select({
          id: captures.id,
          accountIds: captures.accountIds,
          capturedTo: captures.capturedTo,
          receivedAt: captures.receivedAt,
          status: captures.status,
          attributed: captures.attributed,
          quarantined: captures.quarantined
        }).from(captures).where(inWindow)
        const byId = new Map(recent.map((batch) => [batch.id, batch]))
        // The window's captures' operations by their key, not a join PostgreSQL answers by reading every capture's
        // operations.
        const operations = (yield* db.select({
          captureId: captureOperations.captureId,
          operation: captureOperations.operation,
          responses: captureOperations.responses,
          items: captureOperations.items,
          failures: captureOperations.failures,
          firstFailure: captureOperations.firstFailure,
          parserVersion: captureOperations.parserVersion
        }).from(captureOperations).where(and(
          eq(captureOperations.userId, userId),
          sql`${captureOperations.captureId} = any(array(${
            db.select({ id: captures.id }).from(captures).where(inWindow)
          }))`
        ))).flatMap(({ captureId, ...row }) => {
          // A capture received after `recent` was read waits for the next report.
          const batch = byId.get(captureId)
          return batch === undefined
            ? []
            : [{ ...row, accountIds: batch.accountIds, at: batch.capturedTo, receivedAt: batch.receivedAt }]
        })
        const unknown = yield* db.select().from(unknownOperations).where(and(
          eq(unknownOperations.userId, userId),
          gte(unknownOperations.seenAt, since),
          isNotNull(unknownOperations.pageKind)
        )).orderBy(desc(unknownOperations.seenAt))

        // Drift is the current parser's: what an older one failed at says nothing about what it reads now.
        const drift = driftOf(
          operations.filter((row) => row.parserVersion === PARSER_VERSION).map((row) => ({
            operation: row.operation,
            at: row.at ?? row.receivedAt,
            items: row.items,
            failures: row.failures,
            firstFailure: row.firstFailure
          }))
        ).filter((each) => each.failed > 0 || each.streak > 0)
        const byOperation = new Map<string, Array<typeof unknown[number]>>()
        for (const row of unknown) {
          if (captureRule(row.operation) !== "dropped" || isBackground(row.operation)) continue
          const rows = byOperation.get(row.operation)
          if (rows === undefined) byOperation.set(row.operation, [row])
          else rows.push(row)
        }

        return new CaptureHealth({
          accounts: active.map((account) => {
            const mine = recent.filter((batch) => batch.accountIds.includes(account.id))
            const failing = new Map<string, { -readonly [K in keyof OperationHealth]: OperationHealth[K] }>()
            for (const row of operations) {
              if (!row.accountIds.includes(account.id) || row.failures === 0) continue
              const tally = failing.get(row.operation) ??
                { operation: row.operation, responses: 0, failures: 0, firstFailure: null }
              tally.responses += row.responses
              tally.failures += row.failures
              tally.firstFailure ??= row.firstFailure
              failing.set(row.operation, tally)
            }
            return {
              accountId: account.id,
              lastCaptureAt: last.get(account.id) ?? null,
              captures: mine.length,
              failing: [...failing.values()].sort((a, b) => b.failures - a.failures)
            }
          }),
          failed: recent.filter((batch) => batch.status === "failed").length,
          unattributed:
            recent.filter((batch) => (batch.status === "parsed" || batch.status === "partial") && !batch.attributed)
              .length,
          partial: recent.filter((batch) => batch.status === "partial").length,
          quarantined: recent.filter((batch) => batch.quarantined > 0).length,
          drift,
          unknown: [...byOperation].map(([operation, rows]) => ({
            operation,
            count: rows.length,
            pageKinds: [...new Set(rows.flatMap((row) => row.pageKind === null ? [] : [row.pageKind]))].sort(),
            pagePaths: [...new Set(rows.map((row) => row.pagePath))].slice(0, 10),
            queryId: rows[0]!.queryId,
            variableKeys: rows[0]!.variableKeys,
            firstSeenAt: rows[rows.length - 1]!.seenAt,
            lastSeenAt: rows[0]!.seenAt
          })).sort((a, b) => b.count - a.count)
        })
      }, Effect.orDie)

      return Captures.of({ resume, receive, attributePending, health, sweep })
    })
  )
}
