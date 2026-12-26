import { CaptureId, DeviceId, type UserId } from "@envoyos/tide-domain/Ids"
import { eq } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import { fromString, toUUID } from "typeid-js"
import { Database } from "../../platform/db/Database.ts"
import { ObjectStorage } from "../../platform/storage/ObjectStorage.ts"
import type { PublishedFile } from "../../platform/storage/StoredObject.ts"
import { Intents } from "../../roles/Intents.ts"
import { askParse } from "./CaptureResume.ts"
import { gunzipText } from "./Gzip.ts"
import { captures } from "./tables.ts"

/**
 * Some stored batches name no device (stored before they carried one), and the restore wasn't given one to use.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class RestoreNeedsDevice
  extends Schema.TaggedError<RestoreNeedsDevice>("@envoyos/tide-server/CaptureRestore/RestoreNeedsDevice")(
    "RestoreNeedsDevice",
    { batches: Schema.Number }
  )
{}

/**
 * What a restore found and did (or, dry, would do).
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface RestoreReport {
  /** Stored batches among the user's files. */
  readonly objects: number
  /** Batches the user already has a row for: left alone. */
  readonly present: number
  /** Rows made. */
  readonly restored: number
  /** Batches copied from another user's files to this user's. */
  readonly copied: number
  /** Batches that don't read as one, by key, with why. Skipped; the rest still restore. */
  readonly broken: ReadonlyArray<{ readonly key: string; readonly why: string }>
}

// `<captureId>.json.gz`: the name `Captures.receive` gives a batch's file, the last segment of its key.
const NAME = /^(capture_[0-9a-z]{26})\.json\.gz$/

// The batch as stored: the records tide kept, and the envelope around them. `deviceId` and `receivedAt` are missing
// from batches stored before 2026-12-11.
const StoredBatch = Schema.Struct({
  batchId: Schema.String,
  extension: Schema.String,
  deviceId: Schema.optionalKey(DeviceId),
  receivedAt: Schema.optionalKey(Schema.Number),
  records: Schema.Array(Schema.Unknown)
})

// A capture id is a typeid over a UUIDv7, whose first 48 bits are its creation time in milliseconds: when it arrived.
const createdAt = (captureId: string) =>
  Number.parseInt(toUUID(fromString(captureId, "capture")).replaceAll("-", "").slice(0, 12), 16)

/**
 * Rebuilds a user's `captures` rows from the batches in Core storage, so a reset database gets every raw capture
 * back. The batches are listed from Core, not Tide's key index, which the reset emptied too. Each stored batch the
 * user has no row for gets its key back and a row, `stored` and flagged `restored`, and its parse is asked for.
 * Restoring again adds nothing. With `fromUserId`, the batches are read from that user's files (the same person under
 * the id they had before a reset) and copied to this user's; the originals stay.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class CaptureRestore extends Context.Service<CaptureRestore, {
  /**
   * Restores the user's captures. `deviceId` is the device for batches that don't name theirs; without it such
   * batches fail the whole restore with `RestoreNeedsDevice` before anything is written. `dryRun` reads everything
   * and writes nothing.
   */
  readonly restore: (options: {
    readonly userId: UserId
    readonly fromUserId?: UserId | undefined
    readonly deviceId?: DeviceId | undefined
    readonly dryRun: boolean
  }) => Effect.Effect<RestoreReport, RestoreNeedsDevice>
}>()("@envoyos/tide-server/CaptureRestore") {
  static readonly layer = Layer.effect(
    CaptureRestore,
    Effect.gen(function*() {
      const db = yield* Database
      const storage = yield* ObjectStorage
      const queue = yield* Intents

      const restore = Effect.fn("CaptureRestore.restore")(function*(options: {
        readonly userId: UserId
        readonly fromUserId?: UserId | undefined
        readonly deviceId?: DeviceId | undefined
        readonly dryRun: boolean
      }) {
        const from = options.fromUserId ?? options.userId
        const listed = (yield* storage.published(from).pipe(Effect.orDie)).flatMap((file) => {
          const captureId = NAME.exec(file.name)?.[1]
          return Schema.is(CaptureId)(captureId) ? [{ file, captureId }] : []
        })
        const rows = yield* db.select({ id: captures.id, batchId: captures.batchId }).from(captures)
          .where(eq(captures.userId, options.userId)).pipe(Effect.orDie)
        const present = new Set(rows.map(({ batchId }) => batchId))
        const presentIds = new Set<string>(rows.map(({ id }) => id))

        // Every batch read first, so a missing device fails the restore before anything is written.
        const broken: Array<{ readonly key: string; readonly why: string }> = []
        const missing: Array<{
          readonly file: PublishedFile
          readonly key: string
          readonly captureId: CaptureId
          readonly batch: typeof StoredBatch.Type
        }> = []
        let already = 0
        // The key `Captures.receive` gave the batch: under the day it arrived.
        const keyOf = (captureId: string, receivedAt: number) =>
          `users/${options.userId}/captures/${
            DateTime.formatIso(DateTime.makeUnsafe(receivedAt)).slice(0, 10)
          }/${captureId}.json.gz`
        for (const { captureId, file } of listed) {
          // A batch whose row is back is left unread, so a restore run again after it stopped reads only what's left.
          if (presentIds.has(captureId)) {
            already += 1
            continue
          }
          const key = keyOf(captureId, createdAt(captureId))
          const object = yield* storage.read(from, file).pipe(Effect.orDie)
          const text = yield* gunzipText(object.body).pipe(Effect.result)
          const json = Result.flatMap(text, (value) => Result.try(() => JSON.parse(value) as unknown))
          if (Result.isFailure(json)) {
            broken.push({ key, why: "Not gzipped JSON" })
            continue
          }
          const batch = Schema.decodeUnknownResult(StoredBatch)(json.success)
          if (Result.isFailure(batch)) {
            broken.push({ key, why: "Not a stored batch" })
            continue
          }
          if (present.has(batch.success.batchId)) {
            already += 1
            continue
          }
          missing.push({
            file,
            key: keyOf(captureId, batch.success.receivedAt ?? createdAt(captureId)),
            captureId,
            batch: batch.success
          })
        }

        const deviceless = missing.filter(({ batch }) => batch.deviceId === undefined).length
        if (deviceless > 0 && options.deviceId === undefined) {
          return yield* new RestoreNeedsDevice({ batches: deviceless })
        }

        if (options.dryRun) {
          return {
            objects: listed.length,
            present: already,
            restored: missing.length,
            copied: from === options.userId ? 0 : missing.length,
            broken
          } satisfies RestoreReport
        }

        let copied = 0
        let restored = 0
        for (const { batch, captureId, file, key } of missing) {
          if (from === options.userId) yield* storage.recover(key, file).pipe(Effect.orDie)
          else {
            // Read again rather than held: a user's batches together can be far larger than one is.
            yield* storage.put(key, yield* storage.read(from, file).pipe(Effect.orDie)).pipe(Effect.orDie)
            copied += 1
          }
          const now = yield* DateTime.now
          yield* db.transaction(Effect.fnUntraced(function*(tx) {
            const [created] = yield* tx.insert(captures).values({
              userId: options.userId,
              id: captureId,
              deviceId: batch.deviceId ?? options.deviceId!,
              batchId: batch.batchId,
              extension: batch.extension,
              receivedAt: DateTime.makeUnsafe(batch.receivedAt ?? createdAt(captureId)),
              kept: batch.records.length,
              // What was dropped or refused on arrival isn't stored; quarantined records are counted again on parsing.
              dropped: 0,
              refused: 0,
              quarantined: 0,
              bytes: file.bytes,
              storageKey: key,
              status: "stored",
              attributed: false,
              flags: ["restored"],
              dispatchedAt: now
            }).onConflictDoNothing().returning({ id: captures.id })
            if (created !== undefined) yield* askParse(queue, options.userId, captureId, now)
          })).pipe(Effect.orDie)
          restored += 1
        }

        return { objects: listed.length, present: already, restored, copied, broken } satisfies RestoreReport
      })

      return CaptureRestore.of({ restore })
    })
  )
}
