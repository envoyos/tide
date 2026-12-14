// An uploaded batch's records, sorted without IO into what tide keeps and what it never may: each record that reads
// as a capture record is kept, refused or dropped by its operation's rule; one that doesn't (a newer extension's, a
// damaged one) is kept as it came, quarantined, unless it could hold what tide must refuse. Raw records are kept so a
// parser fix can read them later; nothing is ever kept that names messages, tokens, settings or a private page, by the
// page it was made on, opened or linked to.
import { type CaptureRecord, CaptureRecord as CaptureRecordSchema } from "@envoyos/tide-domain/capture/Capture"
import { captureRule, isNeverKept } from "@envoyos/tide-x/Operations"
import { isPrivatePage, isPrivateUrl } from "@envoyos/tide-x/Pages"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"

/**
 * What becomes of one uploaded record.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type RecordFate =
  | { readonly _tag: "Kept"; readonly record: CaptureRecord }
  | { readonly _tag: "Quarantined"; readonly raw: unknown; readonly reason: string }
  | { readonly _tag: "Dropped" }
  | { readonly _tag: "Refused" }

const decodeRecord = Schema.decodeUnknownResult(CaptureRecordSchema)

// Whether `field` of `value`, when present, is a page `isPrivate` refuses, or isn't text: a page that can't be read is
// treated as private.
const namesPrivate = (value: unknown, field: string, isPrivate: (text: string) => boolean): boolean => {
  if (!Predicate.hasProperty(value, field) || value[field] === undefined) return false
  const text = value[field]
  return !Predicate.isString(text) || isPrivate(text)
}

/**
 * Whether `raw`, read or not, names a private page of X's: the page it was made on (`pageUrl`, an unknown operation's
 * `pagePath`), the page opened (`url`), a link clicked (`target.href`), or the page a post was seen on.
 *
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const isPrivateRecord = (raw: unknown): boolean => {
  if (namesPrivate(raw, "pagePath", isPrivatePage)) return true
  if (namesPrivate(raw, "pageUrl", isPrivateUrl) || namesPrivate(raw, "url", isPrivateUrl)) return true
  if (Predicate.hasProperty(raw, "target") && namesPrivate(raw.target, "href", isPrivateUrl)) return true
  const posts = Predicate.hasProperty(raw, "posts") ? raw.posts : undefined
  return Array.isArray(posts) && posts.some((post) => namesPrivate(post, "pageUrl", isPrivateUrl))
}

/**
 * What becomes of `raw`, one record of an uploaded batch: kept when it reads as a record tide keeps; refused when its
 * operation or page is one tide must never keep, or when it looks like a response whose operation can't be read;
 * dropped when it is a response of an operation tide doesn't read; otherwise quarantined: kept as it came, with why it
 * didn't read.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const fateOf = (raw: unknown): RecordFate => {
  const operation = Predicate.hasProperty(raw, "operation") ? raw.operation : undefined
  const kind = Predicate.hasProperty(raw, "kind") ? raw.kind : undefined

  // What a record names is checked before anything else, whether or not the rest of it reads. A `seen` record with a
  // post seen on a private page is refused whole: only older extensions send one.
  if (Predicate.isString(operation) && isNeverKept(operation)) return { _tag: "Refused" }
  if (isPrivateRecord(raw)) return { _tag: "Refused" }
  if ((kind === "response" || Predicate.hasProperty(raw, "body")) && !Predicate.isString(operation)) {
    return { _tag: "Refused" }
  }

  const decoded = decodeRecord(raw)
  if (Result.isSuccess(decoded)) {
    const record = decoded.success
    if (record.kind !== "response") return { _tag: "Kept", record }
    const rule = captureRule(record.operation)
    return rule === "parsed" || rule === "kept" ? { _tag: "Kept", record } : { _tag: "Dropped" }
  }
  if (kind === "response" && Predicate.isString(operation) && captureRule(operation) === "dropped") {
    return { _tag: "Dropped" }
  }
  return { _tag: "Quarantined", raw, reason: decoded.failure.message.slice(0, 300) }
}

/**
 * A stored batch read back: its records that read, and those kept as they came (by their place in the batch).
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface StoredRecords {
  readonly records: ReadonlyArray<{ readonly index: number; readonly record: CaptureRecord }>
  readonly quarantined: ReadonlyArray<{ readonly index: number; readonly reason: string }>
}

/**
 * The records of a stored batch's `records`, read one by one: one that doesn't read as a capture record (stored as it
 * came, or read by an older schema) is set aside with why, and the rest are still read. One that names a private page
 * (stored before tide refused those) is never read.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const storedRecordsOf = (records: ReadonlyArray<unknown>): StoredRecords => {
  const read: Array<{ index: number; record: CaptureRecord }> = []
  const quarantined: Array<{ index: number; reason: string }> = []
  records.forEach((raw, index) => {
    if (isPrivateRecord(raw)) return
    const decoded = decodeRecord(raw)
    if (Result.isSuccess(decoded)) read.push({ index, record: decoded.success })
    else quarantined.push({ index, reason: decoded.failure.message.slice(0, 300) })
  })
  return { records: read, quarantined }
}
