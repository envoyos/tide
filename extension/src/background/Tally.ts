// The counts the popup shows, kept in IndexedDB as records arrive: per X account and per minute, with each post,
// person, article, medium, notification and search counted once a day per account. Independent of the queue and the
// archive, so the numbers stay right whether records upload, stay local or neither.
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { dayOf } from "../capture/Day.ts"
import type { CaptureRecord } from "../capture/PageRecord.ts"
import { database, result } from "../platform/IndexedDb.ts"
import type { StorageError } from "../platform/StorageError.ts"
import {
  addCounts,
  type Counts,
  type DistinctKind,
  type MinuteCounts,
  NO_COUNTS,
  type Viewer
} from "../protocol/Counts.ts"
import { type Contents, contentsOf } from "./Contents.ts"

// `parser` read the minute's records; rows written before it was kept have none.
interface MinuteRow extends MinuteCounts {
  readonly key: string
  readonly parser?: number
}

// What an older parser couldn't read says nothing about what this one reads, so an update that fixes it clears it.
const currentCounts = ({ counts, parser }: MinuteRow): Counts =>
  parser === PARSER_VERSION ? counts : { ...counts, failures: 0, unknown: 0 }

// Rows written before avatars were kept have no `avatarUrl`.
interface ViewerRow {
  readonly viewerId: string
  readonly handle: string
  readonly avatarUrl?: string | null
}

const MINUTES = "minutes"
const IDS = "ids"
const VIEWERS = "viewers"
const KINDS: ReadonlyArray<DistinctKind> = ["posts", "people", "articles", "media", "notifications", "searches"]

// Keys sort by minute as text: minutes are padded to the same width.
const minuteKey = (minute: number) => String(minute).padStart(10, "0")

const open = (name: string) =>
  database(name, 1, (db) => {
    db.createObjectStore(MINUTES, { keyPath: "key" })
    db.createObjectStore(IDS)
    db.createObjectStore(VIEWERS, { keyPath: "viewerId" })
  })

// What `record` holds, or a single failure when reading it throws.
const contentsOrFailure = (record: CaptureRecord): Contents => {
  try {
    return contentsOf(record)
  } catch {
    return {
      ids: { posts: [], people: [], articles: [], media: [], notifications: [], searches: [] },
      counts: { records: 1, seen: 0, timelines: 0, analytics: 0, failures: 1, unknown: 0 },
      viewer: null
    }
  }
}

/** The tally. As with the queue, failures of IndexedDB itself are defects. */
export class Tally extends Context.Service<Tally, {
  /**
   * Counts `records` (stamped, of one tab's capture) in their minutes; `handle` names their X account when the page
   * showed it. `offsetMinutes` sets where the day starts for counting each id once.
   */
  readonly add: (
    records: ReadonlyArray<CaptureRecord>,
    handle: string | null,
    offsetMinutes: number
  ) => Effect.Effect<void, StorageError>
  /** Every minute counted from `from` on. */
  readonly since: (from: number) => Effect.Effect<ReadonlyArray<MinuteCounts>, StorageError>
  /** Each X account signed in that a capture named: its own profile in a response, or the handle the page showed. */
  readonly viewers: Effect.Effect<ReadonlyMap<string, Viewer>, StorageError>
  /** Forgets the minutes before `before`, and the ids of days before `day` (`YYYY-MM-DD`). */
  readonly prune: (before: number, day: string) => Effect.Effect<void, StorageError>
}>()("@envoyos/tide-extension/Tally") {
  /** The tally in IndexedDB database `name` (`tide-tally` in the extension; a fresh one per test). */
  static readonly layerAt = (name: string) =>
    Layer.effect(
      Tally,
      Effect.gen(function*() {
        const { transact } = yield* open(name)

        const add = Effect.fn("Tally.add")(function*(
          records: ReadonlyArray<CaptureRecord>,
          handle: string | null,
          offsetMinutes: number
        ) {
          if (records.length === 0) return
          // Parsed before the transaction opens: it would commit while a large response is read. A record the parser
          // throws on counts as one tide couldn't read, and the rest are still counted.
          const read = records.map((record) => ({ record, contents: contentsOrFailure(record) }))

          yield* transact([MINUTES, IDS, VIEWERS], "readwrite", async (transaction) => {
            const minutes = transaction.objectStore(MINUTES)
            const ids = transaction.objectStore(IDS)

            const keys = new Set<string>()
            const keyed = read.map(({ contents, record }) => {
              const prefix = `${dayOf(record.capturedAt, offsetMinutes)}|${record.viewerId ?? "-"}`
              return KINDS.map((kind) => {
                const fresh = contents.ids[kind].map((id) => `${prefix}|${kind}|${id}`)
                  .filter((key) => !keys.has(key))
                for (const key of fresh) keys.add(key)
                return fresh
              })
            })
            const known = await Promise.all([...keys].map((key) => result(ids.getKey(key))))
            const counted = new Set([...keys].filter((_, index) => known[index] === undefined))
            for (const key of counted) ids.put(1, key)

            const byMinute = new Map<string, MinuteRow>()
            read.forEach(({ contents, record }, index) => {
              const minute = Math.floor(record.capturedAt / 60_000)
              const key = `${minuteKey(minute)}|${record.viewerId ?? "-"}`
              const distinct: Partial<Counts> = Object.fromEntries(
                KINDS.map((kind, at) => [kind, keyed[index]![at]!.filter((id) => counted.has(id)).length])
              )
              const before = byMinute.get(key) ??
                { key, minute, viewerId: record.viewerId, counts: NO_COUNTS, parser: PARSER_VERSION }
              byMinute.set(key, { ...before, counts: addCounts(addCounts(before.counts, contents.counts), distinct) })
            })
            const stored = await Promise.all([...byMinute.keys()].map((key) => result(minutes.get(key))))
            ;[...byMinute.values()].forEach((row, index) => {
              const before = stored[index] as MinuteRow | undefined
              minutes.put(before === undefined ? row : { ...row, counts: addCounts(currentCounts(before), row.counts) })
            })

            // The account's own profile in a response names it best; the page's handle only when none did.
            const named = new Map<string, Viewer>()
            const viewerId = records[0]!.viewerId
            if (handle !== null && viewerId !== null) named.set(viewerId, { handle, avatarUrl: null })
            for (const { contents, record } of read) {
              if (contents.viewer === null || record.viewerId === null) continue
              const before = named.get(record.viewerId)
              named.set(record.viewerId, {
                handle: contents.viewer.handle,
                avatarUrl: contents.viewer.avatarUrl ?? before?.avatarUrl ?? null
              })
            }
            const viewers = transaction.objectStore(VIEWERS)
            const knownViewers = await Promise.all([...named.keys()].map((id) => result(viewers.get(id))))
            ;[...named].forEach(([id, viewer], index) => {
              const before = knownViewers[index] as ViewerRow | undefined
              viewers.put(
                {
                  viewerId: id,
                  handle: viewer.handle,
                  avatarUrl: viewer.avatarUrl ?? before?.avatarUrl ?? null
                } satisfies ViewerRow
              )
            })
          })
        })

        const since = Effect.fn("Tally.since")(function*(from: number) {
          const rows = yield* transact([MINUTES], "readonly", (transaction) =>
            result(
              transaction.objectStore(MINUTES).getAll(IDBKeyRange.lowerBound(minuteKey(Math.floor(from / 60_000))))
            ))
          return (rows as Array<MinuteRow>).map((row) => ({
            minute: row.minute,
            viewerId: row.viewerId,
            counts: currentCounts(row)
          }))
        })

        const viewers = transact([VIEWERS], "readonly", async (transaction) => {
          const rows = (await result(transaction.objectStore(VIEWERS).getAll())) as Array<ViewerRow>
          return new Map(rows.map((row): [string, Viewer] => [
            row.viewerId,
            { handle: row.handle, avatarUrl: row.avatarUrl ?? null }
          ]))
        })

        const prune = Effect.fn("Tally.prune")(function*(before: number, day: string) {
          yield* transact([MINUTES, IDS], "readwrite", async (transaction) => {
            transaction.objectStore(MINUTES).delete(
              IDBKeyRange.upperBound(minuteKey(Math.floor(before / 60_000)), true)
            )
            transaction.objectStore(IDS).delete(IDBKeyRange.upperBound(day, true))
          })
        })

        return Tally.of({ add, since, viewers, prune })
      })
    )

  static readonly layer = Tally.layerAt("tide-tally")
}
