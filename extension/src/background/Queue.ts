// What waits to be uploaded, in IndexedDB so it survives the service worker stopping, the browser closing and days
// offline. Records are queued under the connection (server and token) they were captured with; a batch is fixed once
// formed, with its id, so a retry sends the same batch and tide stores it once. A queued record that names a private
// page (an older build's) never goes up: it leaves the queue when the next batch is formed. A batch tide keeps failing
// on is set aside, with its id, so the ones after it can go; "Upload now" queues it again.
import type { CaptureBatch } from "@envoyos/tide-domain/capture/Capture"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { publicPartOf } from "../capture/Privacy.ts"
import { committed, openDatabase, result } from "../shared/IndexedDb.ts"
import { fitsInBatch, recordBytes } from "./Batches.ts"

/** A record as uploaded: stamped with when it was captured and as which X account. */
export type CaptureRecord = CaptureBatch["records"][number]

/** A batch waiting to be uploaded, under the connection its records were captured with. */
export interface PendingBatch {
  readonly batchId: string
  readonly connection: string
  readonly records: ReadonlyArray<CaptureRecord>
}

interface QueuedRow {
  readonly seq?: number
  readonly connection: string
  readonly bytes: number
  readonly record: CaptureRecord
}

interface BatchRow {
  readonly batchId: string
  readonly connection: string
  readonly seqs: ReadonlyArray<number>
}

interface SetAsideRow {
  readonly seq?: number
  readonly batchId: string
  readonly connection: string
  readonly bytes: number
  readonly rows: ReadonlyArray<QueuedRow>
}

interface TotalsRow {
  readonly key: "totals"
  readonly records: number
  readonly bytes: number
  readonly droppedOldest: number
  /** Records in batches set aside, and their bytes: neither counts as queued. */
  readonly setAside: number
  readonly setAsideBytes: number
}

/** Batches set aside take at most this much: past it the oldest go, counted as dropped. */
const SET_ASIDE_LIMIT_BYTES = 64_000_000

const RECORDS = "records"
const BATCHES = "batches"
const SET_ASIDE = "setAside"
const STATS = "stats"
const NO_TOTALS: TotalsRow = { key: "totals", records: 0, bytes: 0, droppedOldest: 0, setAside: 0, setAsideBytes: 0 }

// Version 2 added the batches set aside: a queue from before keeps its records.
const open = (name: string) =>
  openDatabase(name, 2, (db) => {
    if (!db.objectStoreNames.contains(RECORDS)) {
      db.createObjectStore(RECORDS, { keyPath: "seq", autoIncrement: true }).createIndex("connection", "connection")
      db.createObjectStore(BATCHES, { keyPath: "batchId" })
      db.createObjectStore(STATS, { keyPath: "key" })
    }
    if (!db.objectStoreNames.contains(SET_ASIDE)) {
      db.createObjectStore(SET_ASIDE, { keyPath: "seq", autoIncrement: true }).createIndex("connection", "connection")
    }
  })

/**
 * The upload queue: records in, batches out. Failures of IndexedDB itself (a full disk, a corrupt profile) are
 * defects: nothing the background could do about them would help.
 */
export class Queue extends Context.Service<Queue, {
  /** Queues `records` under `connection`. */
  readonly add: (connection: string, records: ReadonlyArray<CaptureRecord>) => Effect.Effect<void>
  /** The batch to upload next: the one already formed, else a new one from the oldest connection's oldest records. */
  readonly next: (
    limits: { readonly records: number; readonly bytes: number }
  ) => Effect.Effect<PendingBatch | undefined>
  /** The batch went up: its records leave the queue. */
  readonly complete: (batchId: string) => Effect.Effect<void>
  /** The batch is unformed again (tide found it too large): its records wait for a smaller batch. */
  readonly release: (batchId: string) => Effect.Effect<void>
  /** Tide keeps failing on the batch: it leaves the queue, kept with its id, so the batches after it can go. */
  readonly setAside: (batchId: string) => Effect.Effect<void>
  /** Every batch set aside is queued again, with its id, to go before the rest. */
  readonly requeueSetAside: Effect.Effect<void>
  /** Drops the oldest records not in a formed batch until the queue holds at most `maxBytes`. */
  readonly trim: (maxBytes: number) => Effect.Effect<number>
  readonly totals: Effect.Effect<Omit<TotalsRow, "key">>
  /** The connections that have records waiting, queued or set aside. */
  readonly connections: Effect.Effect<ReadonlySet<string>>
}>()("@envoyos/tide-extension/Queue") {
  /** The queue in IndexedDB database `name` (`tide` in the extension; a fresh one per test). */
  static readonly layerAt = (name: string) =>
    Layer.effect(
      Queue,
      Effect.gen(function*() {
        const db = yield* Effect.promise(() => open(name))
        yield* Effect.addFinalizer(() => Effect.sync(() => db.close()))

        // One IndexedDB transaction: `run` queues its requests synchronously, the effect completes when it commits.
        const transact = <A>(
          stores: ReadonlyArray<string>,
          run: (transaction: IDBTransaction) => Promise<A>
        ) =>
          Effect.promise(async () => {
            const transaction = db.transaction([...stores], "readwrite")
            const [value] = await Promise.all([run(transaction), committed(transaction)])
            return value
          })

        const totalsOf = async (stats: IDBObjectStore): Promise<TotalsRow> => ({
          ...NO_TOTALS,
          ...((await result(stats.get("totals"))) as TotalsRow | undefined)
        })

        const add = Effect.fn("Queue.add")(function*(connection: string, records: ReadonlyArray<CaptureRecord>) {
          if (records.length === 0) return
          yield* transact([RECORDS, STATS], async (transaction) => {
            const queued = transaction.objectStore(RECORDS)
            const stats = transaction.objectStore(STATS)
            let bytes = 0
            for (const record of records) {
              const size = recordBytes(record)
              bytes += size
              queued.add({ connection, bytes: size, record } satisfies QueuedRow)
            }
            const totals = await totalsOf(stats)
            stats.put({ ...totals, records: totals.records + records.length, bytes: totals.bytes + bytes })
          })
        })

        const next = Effect.fn("Queue.next")(function*(limits: { readonly records: number; readonly bytes: number }) {
          return yield* transact([RECORDS, BATCHES, STATS], async (transaction): Promise<PendingBatch | undefined> => {
            const queued = transaction.objectStore(RECORDS)
            const batches = transaction.objectStore(BATCHES)
            const stats = transaction.objectStore(STATS)

            // Rows with what may go up of each; rows of which nothing may leave the queue at once.
            const publicRows = async (rows: ReadonlyArray<QueuedRow>) => {
              const kept: Array<QueuedRow> = []
              let bytes = 0
              for (const row of rows) {
                const record = publicPartOf(row.record)
                if (record !== undefined) kept.push(record === row.record ? row : { ...row, record })
                else {
                  queued.delete(row.seq!)
                  bytes += row.bytes
                }
              }
              const removed = rows.length - kept.length
              if (removed > 0) {
                const totals = await totalsOf(stats)
                stats.put({ ...totals, records: totals.records - removed, bytes: totals.bytes - bytes })
              }
              return kept
            }

            const [formed] = (await result(batches.getAll(null, 1))) as Array<BatchRow>
            if (formed !== undefined) {
              const stored = (await Promise.all(formed.seqs.map((seq) => result(queued.get(seq))))) as Array<
                QueuedRow | undefined
              >
              const rows = await publicRows(stored.filter((row) => row !== undefined))
              if (rows.length > 0) {
                if (rows.length < formed.seqs.length) batches.put({ ...formed, seqs: rows.map((row) => row.seq!) })
                return {
                  batchId: formed.batchId,
                  connection: formed.connection,
                  records: rows.map((row) => row.record)
                }
              }
              batches.delete(formed.batchId)
            }

            // The oldest connection's records, oldest first, read one at a time and only until the batch is full: the
            // queue can hold hundreds of MB, and the service worker must never load more than one batch of it.
            for (;;) {
              const [oldest] = (await result(queued.getAll(null, 1))) as Array<QueuedRow>
              if (oldest === undefined) return undefined
              const taken: Array<QueuedRow> = []
              let bytes = 0
              let dropped = 0
              let droppedBytes = 0
              let cursor = await result(queued.index("connection").openCursor(IDBKeyRange.only(oldest.connection)))
              while (cursor !== null) {
                const row = cursor.value as QueuedRow
                const record = publicPartOf(row.record)
                if (record === undefined) {
                  cursor.delete()
                  dropped += 1
                  droppedBytes += row.bytes
                } else if (fitsInBatch({ records: taken.length, bytes }, row.bytes, limits)) {
                  taken.push(record === row.record ? row : { ...row, record })
                  bytes += row.bytes
                } else break
                cursor.continue()
                cursor = await result(cursor.request as IDBRequest<IDBCursorWithValue | null>)
              }
              if (dropped > 0) {
                const totals = await totalsOf(stats)
                stats.put({ ...totals, records: totals.records - dropped, bytes: totals.bytes - droppedBytes })
              }
              // Every record of that connection was private and has left the queue: the next connection's are read.
              if (taken.length === 0) continue
              const batch: BatchRow = {
                batchId: crypto.randomUUID(),
                connection: oldest.connection,
                seqs: taken.map((row) => row.seq!)
              }
              batches.put(batch)
              return { batchId: batch.batchId, connection: batch.connection, records: taken.map((row) => row.record) }
            }
          })
        })

        const complete = Effect.fn("Queue.complete")(function*(batchId: string) {
          yield* transact([RECORDS, BATCHES, STATS], async (transaction) => {
            const queued = transaction.objectStore(RECORDS)
            const batches = transaction.objectStore(BATCHES)
            const stats = transaction.objectStore(STATS)
            const batch = (await result(batches.get(batchId))) as BatchRow | undefined
            if (batch === undefined) return
            const rows = (await Promise.all(batch.seqs.map((seq) => result(queued.get(seq))))) as Array<QueuedRow>
            for (const seq of batch.seqs) queued.delete(seq)
            batches.delete(batchId)
            const totals = await totalsOf(stats)
            stats.put({
              ...totals,
              records: totals.records - rows.length,
              bytes: totals.bytes - rows.reduce((sum, row) => sum + row.bytes, 0)
            })
          })
        })

        const release = Effect.fn("Queue.release")(function*(batchId: string) {
          yield* transact([BATCHES], async (transaction) => {
            transaction.objectStore(BATCHES).delete(batchId)
          })
        })

        const setAside = Effect.fn("Queue.setAside")(function*(batchId: string) {
          yield* transact([RECORDS, BATCHES, SET_ASIDE, STATS], async (transaction) => {
            const queued = transaction.objectStore(RECORDS)
            const batches = transaction.objectStore(BATCHES)
            const aside = transaction.objectStore(SET_ASIDE)
            const stats = transaction.objectStore(STATS)
            const batch = (await result(batches.get(batchId))) as BatchRow | undefined
            if (batch === undefined) return
            const rows = ((await Promise.all(batch.seqs.map((seq) => result(queued.get(seq))))) as Array<
              QueuedRow | undefined
            >).filter((row) => row !== undefined)
            for (const seq of batch.seqs) queued.delete(seq)
            batches.delete(batchId)
            const bytes = rows.reduce((sum, row) => sum + row.bytes, 0)
            aside.add({ batchId, connection: batch.connection, bytes, rows } satisfies SetAsideRow)

            const totals = await totalsOf(stats)
            let setAsideRecords = totals.setAside + rows.length
            let setAsideBytes = totals.setAsideBytes + bytes
            let dropped = 0
            // The oldest set aside go past the limit; the one just set aside stays, however large.
            let cursor = await result(aside.openCursor())
            while (cursor !== null && setAsideBytes > SET_ASIDE_LIMIT_BYTES) {
              const oldest = cursor.value as SetAsideRow
              if (oldest.batchId === batchId) break
              cursor.delete()
              setAsideRecords -= oldest.rows.length
              setAsideBytes -= oldest.bytes
              dropped += oldest.rows.length
              cursor.continue()
              cursor = await result(cursor.request as IDBRequest<IDBCursorWithValue | null>)
            }
            stats.put({
              ...totals,
              records: totals.records - rows.length,
              bytes: totals.bytes - bytes,
              droppedOldest: totals.droppedOldest + dropped,
              setAside: setAsideRecords,
              setAsideBytes
            })
          })
        })

        const requeueSetAside = transact([RECORDS, BATCHES, SET_ASIDE, STATS], async (transaction) => {
          const queued = transaction.objectStore(RECORDS)
          const batches = transaction.objectStore(BATCHES)
          const aside = transaction.objectStore(SET_ASIDE)
          const stats = transaction.objectStore(STATS)
          const all = (await result(aside.getAll())) as Array<SetAsideRow>
          if (all.length === 0) return
          for (const batch of all) {
            // Back under their own sequence numbers: older than what was queued since, so they go first.
            for (const row of batch.rows) queued.put(row)
            batches.put({
              batchId: batch.batchId,
              connection: batch.connection,
              seqs: batch.rows.map((row) => row.seq!)
            })
          }
          aside.clear()
          const totals = await totalsOf(stats)
          stats.put({
            ...totals,
            records: totals.records + totals.setAside,
            bytes: totals.bytes + totals.setAsideBytes,
            setAside: 0,
            setAsideBytes: 0
          })
        }).pipe(Effect.withSpan("Queue.requeueSetAside"))

        const trim = Effect.fn("Queue.trim")(function*(maxBytes: number) {
          return yield* transact([RECORDS, BATCHES, STATS], async (transaction) => {
            const queued = transaction.objectStore(RECORDS)
            const stats = transaction.objectStore(STATS)
            const totals = await totalsOf(stats)
            if (totals.bytes <= maxBytes) return 0

            const formed = new Set(
              ((await result(transaction.objectStore(BATCHES).getAll())) as Array<BatchRow>).flatMap((batch) =>
                batch.seqs
              )
            )
            let bytes = totals.bytes
            let dropped = 0
            let cursor = await result(queued.openCursor())
            while (cursor !== null && bytes > maxBytes) {
              const row = cursor.value as QueuedRow
              if (!formed.has(row.seq!)) {
                cursor.delete()
                bytes -= row.bytes
                dropped += 1
              }
              cursor.continue()
              cursor = await result(cursor.request as IDBRequest<IDBCursorWithValue | null>)
            }
            stats.put({
              ...totals,
              records: totals.records - dropped,
              bytes,
              droppedOldest: totals.droppedOldest + dropped
            })
            return dropped
          })
        })

        const totals = Effect.promise(async () => {
          const { key: _key, ...rest } = await totalsOf(db.transaction(STATS).objectStore(STATS))
          return rest
        })

        const connections = Effect.promise(async () => {
          const transaction = db.transaction([RECORDS, SET_ASIDE])
          const keys = new Set<string>()
          const read = (index: IDBIndex) =>
            new Promise<void>((resolve, reject) => {
              const cursor = index.openKeyCursor(null, "nextunique")
              cursor.onsuccess = () => {
                if (cursor.result === null) return resolve()
                keys.add(cursor.result.key as string)
                cursor.result.continue()
              }
              cursor.onerror = () => reject(cursor.error)
            })
          await Promise.all([
            read(transaction.objectStore(RECORDS).index("connection")),
            read(transaction.objectStore(SET_ASIDE).index("connection"))
          ])
          return keys
        })

        return Queue.of({ add, next, complete, release, setAside, requeueSetAside, trim, totals, connections })
      })
    )

  static readonly layer = Queue.layerAt("tide")
}
