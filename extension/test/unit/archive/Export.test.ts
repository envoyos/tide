import { assert, describe, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { gunzipSync } from "node:zlib"
import { Archive } from "../../../src/archive/Archive.ts"
import { archivedPages, exportFileName, exportRecords } from "../../../src/archive/Export.ts"
import type { CaptureRecord } from "../../../src/capture/PageRecord.ts"
import { StorageError } from "../../../src/platform/StorageError.ts"

const opened = (url: string, capturedAt: number) =>
  ({ kind: "nav", url, how: "pushState", capturedAt, viewerId: "42" }) as CaptureRecord

// An archive holding `pages`, each found by the position the one before it ended at; `null` for one it can't read.
const archiveOf = (...pages: ReadonlyArray<ReadonlyArray<CaptureRecord> | null>) =>
  Layer.mock(Archive, {
    page: ({ after }) => {
      const at = after?.seq ?? 0
      const records = pages[at]
      return records == null
        ? Effect.fail(new StorageError({ store: "tide-archive", reason: "unavailable", cause: "closed" }))
        : Effect.succeed({ records, next: at + 1 < pages.length ? { capturedAt: 0, seq: at + 1 } : null })
    }
  })

const exported = exportRecords(archivedPages({ from: 0, to: Number.MAX_SAFE_INTEGER }, null))

describe("exportRecords", () => {
  it.effect("records over several pages: one gzipped line per record, read back line by line", () => {
    const records = [
      opened("https://x.com/home", Date.UTC(2026, 11, 11, 9, 5, 12)),
      { ...opened("https://x.com/a", Date.UTC(2026, 11, 11, 9, 6)), viewerHandle: "sample123" } as CaptureRecord,
      opened("https://x.com/\n\"quoted\"", Date.UTC(2026, 11, 11, 10, 12, 40))
    ]
    return Effect.gen(function*() {
      const file = yield* exported
      const bytes = yield* Effect.promise(() => file!.blob.arrayBuffer())
      const text = gunzipSync(new Uint8Array(bytes)).toString("utf8")
      const lines = text.split("\n").filter((line) => line.trim() !== "").map((line) => JSON.parse(line))

      assert.deepStrictEqual(lines, records)
      assert.deepStrictEqual(
        { type: file!.blob.type, records: file!.records, first: file!.first, last: file!.last },
        {
          type: "application/gzip",
          records: 3,
          first: Date.UTC(2026, 11, 11, 9, 5, 12),
          last: Date.UTC(2026, 11, 11, 10, 12, 40)
        }
      )
    }).pipe(Effect.provide(archiveOf([records[0]!], [], records.slice(1))))
  })

  it.effect("no records: no file", () =>
    Effect.gen(function*() {
      assert.strictEqual(yield* exported, undefined)
    }).pipe(Effect.provide(archiveOf([], []))))

  it.effect("a page that can't be read: the archive's own failure, not half a file", () =>
    Effect.gen(function*() {
      const failure = yield* Effect.flip(exported)

      assert.strictEqual(failure._tag, "StorageError")
    }).pipe(Effect.provide(archiveOf([opened("https://x.com/home", 1)], null))))
})

describe("exportFileName", () => {
  it("names the file from its first and last records, without colons", () => {
    assert.strictEqual(
      exportFileName(Date.UTC(2026, 11, 11, 9, 5, 12, 345), Date.UTC(2026, 11, 11, 10, 12, 40)),
      "tide-capture-2026-12-11T09-05-12Z-2026-12-11T10-12-40Z.ndjson.gz"
    )
  })
})
