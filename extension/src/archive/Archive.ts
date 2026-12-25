// What the extension keeps on this computer, apart from the upload queue: every record captured, for as long as the
// settings say (`keepLocal`, off by default) and up to a size limit, and for good while offline. The background writes it; the options page reads it to
// download a time range. Records captured offline are pinned: only clearing the archive removes them. A kept record that
// names a private page (an older build's) is never read back out.
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { recordBytes } from "../background/Batches.ts"
import type { CaptureRecord } from "../capture/PageRecord.ts"
import { publicPartOf } from "../capture/Privacy.ts"
import { committed, openDatabase, result } from "../platform/IndexedDb.ts"

interface ArchivedRow {
  readonly seq?: number
  readonly capturedAt: number
  readonly bytes: number
  readonly pinned: boolean
  readonly record: CaptureRecord
}

interface TotalsRow {
  readonly key: "totals"
  readonly records: number
  readonly bytes: number
}

/** Where a page of records ended: the next page starts after it. */
export interface ArchivePosition {
  readonly capturedAt: number
  readonly seq: number
}

/** A page of archived records, oldest first, and where the next one starts (`null` after the last). */
export interface ArchivePage {
  readonly records: ReadonlyArray<CaptureRecord>
  readonly next: ArchivePosition | null
}

/** The most the archive keeps of records captured while uploading; past it the oldest go. Offline captures stay. */
export const ARCHIVE_LIMIT_BYTES = 256_000_000

const RECORDS = "records"
const STATS = "stats"
const NO_TOTALS: TotalsRow = { key: "totals", records: 0, bytes: 0 }

const open = (name: string) =>
  openDatabase(name, 1, (db) => {
    db.createObjectStore(RECORDS, { keyPath: "seq", autoIncrement: true }).createIndex("capturedAt", "capturedAt")
    db.createObjectStore(STATS, { keyPath: "key" })
  })

/** The local archive. As with the queue, failures of IndexedDB itself are defects. */
export class Archive extends Context.Service<Archive, {
  /** Keeps `records`; `pinned` ones (captured offline) outlive the keep-local duration. */
  readonly add: (records: ReadonlyArray<CaptureRecord>, pinned: boolean) => Effect.Effect<void>
  /**
   * Removes the records that aren't pinned and were captured before `before`, then the oldest of the rest until the
   * archive holds at most `maxBytes` (or only pinned records), and returns how many went.
   */
  readonly prune: (limits: { readonly before: number; readonly maxBytes: number }) => Effect.Effect<number>
  /** Removes every record. */
  readonly clear: Effect.Effect<void>
  readonly totals: Effect.Effect<{ readonly records: number; readonly bytes: number }>
  /**
   * The records captured from `from` to `to` (inclusive), oldest first, starting after `after`: up to `limit` read,
   * of which only X account `viewerId`'s when one is given, and never what names a private page (so a page can be
   * empty and still have a next).
   */
  readonly page: (options: {
    readonly from: number
    readonly to: number
    readonly viewerId: string | null
    readonly after: ArchivePosition | null
    readonly limit: number
  }) => Effect.Effect<ArchivePage>
}>()("@envoyos/tide-extension/Archive") {
  /** The archive in IndexedDB database `name` (`tide-archive` in the extension; a fresh one per test). */
  static readonly layerAt = (name: string) =>
    Layer.effect(
      Archive,
      Effect.gen(function*() {
        const db = yield* Effect.promise(() => open(name))
        yield* Effect.addFinalizer(() => Effect.sync(() => db.close()))

        const transact = <A>(
          stores: ReadonlyArray<string>,
          mode: IDBTransactionMode,
          run: (transaction: IDBTransaction) => Promise<A>
        ) =>
          Effect.promise(async () => {
            const transaction = db.transaction([...stores], mode)
            const [value] = await Promise.all([run(transaction), committed(transaction)])
            return value
          })

        const totalsOf = async (stats: IDBObjectStore) =>
          ((await result(stats.get("totals"))) as TotalsRow | undefined) ?? NO_TOTALS

        const add = Effect.fn("Archive.add")(function*(records: ReadonlyArray<CaptureRecord>, pinned: boolean) {
          if (records.length === 0) return
          yield* transact([RECORDS, STATS], "readwrite", async (transaction) => {
            const archived = transaction.objectStore(RECORDS)
            const stats = transaction.objectStore(STATS)
            let bytes = 0
            for (const record of records) {
              const size = recordBytes(record)
              bytes += size
              archived.add({ capturedAt: record.capturedAt, bytes: size, pinned, record } satisfies ArchivedRow)
            }
            const totals = await totalsOf(stats)
            stats.put({ ...totals, records: totals.records + records.length, bytes: totals.bytes + bytes })
          })
        })

        const prune = Effect.fn("Archive.prune")(
          function*(limits: { readonly before: number; readonly maxBytes: number }) {
            return yield* transact([RECORDS, STATS], "readwrite", async (transaction) => {
              const stats = transaction.objectStore(STATS)
              const totals = await totalsOf(stats)
              let dropped = 0
              let bytes = totals.bytes
              // Oldest first: past the keep-local duration they all go, then as many as the size limit asks.
              let cursor = await result(transaction.objectStore(RECORDS).index("capturedAt").openCursor())
              while (cursor !== null) {
                const row = cursor.value as ArchivedRow
                if (row.capturedAt >= limits.before && bytes <= limits.maxBytes) break
                if (!row.pinned) {
                  cursor.delete()
                  dropped += 1
                  bytes -= row.bytes
                }
                cursor.continue()
                cursor = await result(cursor.request as IDBRequest<IDBCursorWithValue | null>)
              }
              if (dropped > 0) stats.put({ ...totals, records: totals.records - dropped, bytes })
              return dropped
            })
          }
        )

        const clear = transact([RECORDS, STATS], "readwrite", async (transaction) => {
          transaction.objectStore(RECORDS).clear()
          transaction.objectStore(STATS).put(NO_TOTALS)
        }).pipe(Effect.withSpan("Archive.clear"))

        const totals = transact([STATS], "readonly", async (transaction) => {
          const { key: _key, ...rest } = await totalsOf(transaction.objectStore(STATS))
          return rest
        })

        const page = Effect.fn("Archive.page")(function*(options: {
          readonly from: number
          readonly to: number
          readonly viewerId: string | null
          readonly after: ArchivePosition | null
          readonly limit: number
        }) {
          const { after, from, limit, to, viewerId } = options
          if (after !== null && after.capturedAt > to) return { records: [], next: null }
          return yield* transact([RECORDS], "readonly", async (transaction): Promise<ArchivePage> => {
            const index = transaction.objectStore(RECORDS).index("capturedAt")
            const records: Array<CaptureRecord> = []
            let cursor = await result(index.openCursor(IDBKeyRange.bound(after?.capturedAt ?? from, to)))
            // Records captured in the same millisecond share an index key: the page resumes after the last one read.
            if (
              cursor !== null && after !== null && cursor.key === after.capturedAt &&
              (cursor.primaryKey as number) <= after.seq
            ) {
              cursor.continuePrimaryKey(after.capturedAt, after.seq + 1)
              cursor = await result(cursor.request as IDBRequest<IDBCursorWithValue | null>)
            }
            let last: ArchivePosition | null = null
            let read = 0
            while (cursor !== null && read < limit) {
              read += 1
              const row = cursor.value as ArchivedRow
              last = { capturedAt: row.capturedAt, seq: row.seq! }
              const record = viewerId === null || row.record.viewerId === viewerId
                ? publicPartOf(row.record)
                : undefined
              if (record !== undefined) records.push(record)
              cursor.continue()
              cursor = await result(cursor.request as IDBRequest<IDBCursorWithValue | null>)
            }
            return { records, next: cursor === null ? null : last }
          })
        })

        return Archive.of({ add, prune, clear, totals, page })
      })
    )

  static readonly layer = Archive.layerAt("tide-archive")
}
