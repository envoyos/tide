/**
 * Rebuilds: a user's stored captures read again by the current parser after a fix, so every table read from them
 * catches up; or first a dry run on a sample, saying what would change without writing.
 *
 * @since 0.0.1
 */
import * as Schema from "effect/Schema"
import { DeviceId, RebuildId } from "../Ids.ts"

/**
 * A capture's parse status: `stored` until parsed, then `parsed`, `partial` (some items failed or some records
 * couldn't be read), `failed` (parsing stopped) or `quarantined` (no record could be read).
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export const CaptureStatus = Schema.Literals(["stored", "parsed", "partial", "failed", "quarantined"])

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type CaptureStatus = typeof CaptureStatus.Type

/**
 * Which captures a rebuild reads: received from `from` (inclusive) to `to` (exclusive), last read by a parser older
 * than `belowVersion`, in one of `statuses`; each `null` (or empty) for any. All of a user's captures when nothing is
 * set.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export const RebuildSelection = Schema.Struct({
  from: Schema.NullOr(Schema.DateTimeUtc),
  to: Schema.NullOr(Schema.DateTimeUtc),
  belowVersion: Schema.NullOr(Schema.Int),
  statuses: Schema.Array(CaptureStatus)
})

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type RebuildSelection = typeof RebuildSelection.Type

/**
 * Rows a table would gain, and of those it had, how many would change.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export const RowChanges = Schema.Struct({ added: Schema.Int, changed: Schema.Int })

/**
 * What a dry run found on its sample: the captures read, the items that failed before and would fail now, and per
 * table the rows added and changed (posts and people by their content; other tables by count).
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export const RebuildReport = Schema.Struct({
  sampled: Schema.Int,
  failuresBefore: Schema.Int,
  failuresAfter: Schema.Int,
  tables: Schema.Record(Schema.String, RowChanges)
})

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type RebuildReport = typeof RebuildReport.Type

/**
 * What a restore after a reset found in storage and did: the stored batches it listed, those the user already had a
 * row for, the rows it made, the batches copied from another user's files, and those that didn't read as a batch.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export const RestoreReport = Schema.Struct({
  objects: Schema.Int,
  present: Schema.Int,
  restored: Schema.Int,
  copied: Schema.Int,
  broken: Schema.Int
})

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type RestoreReport = typeof RestoreReport.Type

/**
 * What a run does: `rebuild` reads the user's stored captures again with the current parser; `restore` makes their
 * `captures` rows again from the batches in storage after a database reset.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export const RebuildKind = Schema.Literals(["rebuild", "restore"])

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type RebuildKind = typeof RebuildKind.Type

/**
 * A rebuild to start: the captures it reads, and whether it is a dry run that reads a sample in transactions it rolls
 * back and reports what would change.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export const RebuildRequest = Schema.Struct({ selection: RebuildSelection, dryRun: Schema.Boolean })

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type RebuildRequest = typeof RebuildRequest.Type

/**
 * A restore after a reset to start: `deviceId` is the device named for stored batches that don't name theirs (batches
 * stored before 2026-12-11); without one, such batches stop the restore before it writes anything.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export const RestoreRequest = Schema.Struct({ deviceId: Schema.NullOr(DeviceId) })

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type RestoreRequest = typeof RestoreRequest.Type

/**
 * A run as Settings shows it: a rebuild (real or a dry run) or a restore, what it selected, how far it got, the parser
 * version it reads with, and how it ended (a dry run's report, a restore's, or why it stopped). One runs at a time.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class Rebuild extends Schema.Class<Rebuild>("@envoyos/tide-domain/capture/Rebuild/Rebuild")({
  id: RebuildId,
  kind: RebuildKind,
  dryRun: Schema.Boolean,
  status: Schema.Literals(["running", "done", "failed"]),
  selection: RebuildSelection,
  total: Schema.Int,
  done: Schema.Int,
  failed: Schema.Int,
  parserVersion: Schema.Int,
  report: Schema.NullOr(RebuildReport),
  restore: Schema.NullOr(RestoreReport),
  error: Schema.NullOr(Schema.String),
  startedAt: Schema.DateTimeUtc,
  finishedAt: Schema.NullOr(Schema.DateTimeUtc)
}) {}
