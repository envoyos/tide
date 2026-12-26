// The upload policy, as pure decisions: which records the background keeps, how many go in a batch, and how long it
// waits after a failed upload.
import { MAX_BATCH_RECORDS } from "@envoyos/tide-domain/capture/Capture"
import { isAnalytics } from "@envoyos/tide-x/Operations"
import type { CaptureRecord, PageRecord } from "../capture/PageRecord.ts"
import type { Settings } from "../platform/Settings.ts"

/**
 * A batch's limits. tide takes 5000 records and 8 MB gzipped, far more JSON than 4 MB, but it reads a batch in one go
 * and answers nobody meanwhile: about 9 ms for this many bytes, 33 ms for four times as many.
 */
export const BATCH_LIMITS = { records: MAX_BATCH_RECORDS, bytes: 4_000_000 } as const

/** The queue's limit while tide can't be reached: past it the oldest records go. */
export const QUEUE_LIMIT_BYTES = 512_000_000

/**
 * Whether `record` is kept under `settings`: nothing while paused, and only what the capture toggles allow. Reports of
 * operations tide doesn't read always are: they hold only names, and are how tide learns X renamed one.
 */
export const isWanted = (record: PageRecord, settings: Settings): boolean => {
  if (settings.paused) return false
  if (record.kind === "unknown") return true
  if (record.kind !== "response") return settings.captureInterface
  return settings.captureAnalytics || !isAnalytics(record.operation)
}

/**
 * About how many bytes `record` takes as JSON, without serializing a response's body: the body's length, plus the rest
 * of the record. The queue and the archive count records with it. Escaping a JSON body's quotes adds about a tenth.
 */
export const recordBytes = (record: CaptureRecord): number =>
  record.kind === "response"
    ? record.body.length + JSON.stringify({ ...record, body: "" }).length
    : JSON.stringify(record).length

/**
 * Whether a record of `size` bytes joins a batch that holds `batch` so far: while both of `limits` allow it, and always
 * as the first, so a record larger than the limit still goes (alone).
 */
export const fitsInBatch = (
  batch: { readonly records: number; readonly bytes: number },
  size: number,
  limits: { readonly records: number; readonly bytes: number }
): boolean => batch.records < limits.records && (batch.records === 0 || batch.bytes + size <= limits.bytes)

const FIRST_RETRY_MS = 30_000
const LAST_RETRY_MS = 30 * 60_000

/**
 * How long to wait before trying again after `failures` failed uploads in a row: 30 seconds, doubling to at most 30
 * minutes, each time somewhere between half and all of it (`random` in [0, 1)) so browsers don't retry together.
 */
export const retryDelay = (failures: number, random: number): number => {
  const ceiling = Math.min(LAST_RETRY_MS, FIRST_RETRY_MS * 2 ** Math.max(0, failures - 1))
  return Math.round(ceiling / 2 + (ceiling / 2) * random)
}
