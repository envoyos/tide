/**
 * Saving kept captures as a file. The archive is read here, in the page, straight from IndexedDB: a large range never
 * passes through messages.
 * @stability unstable
 * @since 0.0.1
 */
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"
import { Archive } from "../../archive/Archive.ts"
import { archivedPages, exportFileName, exportRecords } from "../../archive/Export.ts"
import { type RangeChoice, rangeOf } from "../../archive/Ranges.ts"
import { offsetAt } from "../../capture/Day.ts"

const archiveRuntime = Atom.runtime(Archive.layer)

const save = Effect.fnUntraced(function*(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement("a"), { href: url, download: name }).click()
  // The browser reads the file after the click returns: the URL stays valid a while, whatever the page does next.
  yield* Effect.sync(() => URL.revokeObjectURL(url)).pipe(Effect.delay("1 minute"), Effect.forkDetach)
})

/**
 * What to download: a range, and one X account or every one (`viewerId: null`).
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface DownloadChoice {
  readonly range: RangeChoice
  readonly custom: { readonly from: number | null; readonly to: number | null }
  readonly viewerId: string | null
}

/**
 * Saves the chosen captures as a `.ndjson.gz` file and succeeds with what it holds; `null` when nothing was kept from
 * then. Leaving the page stops it.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const downloadAtom = archiveRuntime.fn(
  Effect.fnUntraced(function*({ custom, range, viewerId }: DownloadChoice) {
    const now = yield* Clock.currentTimeMillis
    const chosen = rangeOf(range, now, offsetAt(now), custom)
    if (chosen === undefined) return null
    const exported = yield* exportRecords(archivedPages(chosen, viewerId))
    if (exported === undefined) return null
    yield* save(exported.blob, exportFileName(exported.first, exported.last))
    return { records: exported.records, bytes: exported.blob.size }
  })
)
