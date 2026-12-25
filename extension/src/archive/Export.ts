/**
 * A download of kept records: one JSON record per line, gzipped (`*.ndjson.gz`, read with `gunzip -c` or any NDJSON
 * reader). Records are read, encoded and compressed a page at a time, so a large range never sits in memory as text.
 * @stability unstable
 * @since 0.0.1
 */
import * as Data from "effect/Data"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as Stream from "effect/Stream"
import type { CaptureRecord } from "../capture/PageRecord.ts"
import type { StorageError } from "../platform/StorageError.ts"
import { Archive, type ArchivePosition } from "./Archive.ts"
import type { TimeRange } from "./Ranges.ts"

const PAGE_RECORDS = 500

/**
 * The browser couldn't compress the records into a file.
 * @stability unstable
 * @category errors
 * @since 0.0.1
 */
export class ExportError extends Data.TaggedError("ExportError")<{ readonly cause: unknown }> {}

/**
 * A finished download: the gzipped file, how many records it holds, and when the first and last were captured.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Exported {
  readonly blob: Blob
  readonly records: number
  readonly first: number
  readonly last: number
}

// `2026-12-11T09:05:12.345Z` as `2026-12-11T09-05-12Z`: no colons, which file systems refuse.
const stampOf = (at: number) => `${new Date(at).toISOString().slice(0, 19).replaceAll(":", "-")}Z`

/**
 * The file's name, from when its first and last records were captured: `tide-capture-<from>-<to>.ndjson.gz`.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const exportFileName = (first: number, last: number): string =>
  `tide-capture-${stampOf(first)}-${stampOf(last)}.ndjson.gz`

/**
 * The archive's records in `range`, oldest first, of X account `viewerId` or of every one (`null`): a page at a time,
 * each read once the one before it was used.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const archivedPages = (
  range: TimeRange,
  viewerId: string | null
): Stream.Stream<ReadonlyArray<CaptureRecord>, StorageError, Archive> =>
  Stream.paginate(
    null,
    Effect.fnUntraced(function*(after: ArchivePosition | null) {
      const archive = yield* Archive
      const page = yield* archive.page({ ...range, viewerId, after, limit: PAGE_RECORDS })
      return [[page.records], Option.fromNullOr(page.next)] as const
    })
  )

/**
 * Encodes `pages` (oldest first) into a gzipped file; `undefined` when they hold no record. Interrupting it stops
 * reading and drops what was compressed.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const exportRecords = Effect.fn("Export.exportRecords")(
  function*<E, R>(pages: Stream.Stream<ReadonlyArray<CaptureRecord>, E, R>) {
    const encoder = new TextEncoder()
    const gzip = new CompressionStream("gzip")
    const writer = gzip.writable.getWriter()
    let records = 0
    let first = 0
    let last = 0

    const write = pages.pipe(
      Stream.filter((page) => page.length > 0),
      Stream.runForEach((page) => {
        if (records === 0) first = page[0]!.capturedAt
        records += page.length
        last = page[page.length - 1]!.capturedAt
        const lines = page.map((record) => `${JSON.stringify(record)}\n`).join("")
        // Settles once the compressor has room again, so the next page waits for it.
        return Effect.tryPromise({
          try: () => writer.write(encoder.encode(lines)),
          catch: (cause) => new ExportError({ cause })
        })
      }),
      Effect.andThen(Effect.tryPromise({
        try: () => writer.close(),
        catch: (cause) => new ExportError({ cause })
      })),
      Effect.onError(() => Effect.ignore(Effect.tryPromise(() => writer.abort())))
    )
    const read = Effect.tryPromise({
      try: () => new Response(gzip.readable, { headers: { "content-type": "application/gzip" } }).blob(),
      catch: (cause) => new ExportError({ cause })
    })

    // Together: the compressor holds little, so writing waits for reading.
    const [, blob] = yield* Effect.all([write, read], { concurrency: "unbounded" })
    return records === 0 ? undefined : { blob, records, first, last } satisfies Exported
  }
)
