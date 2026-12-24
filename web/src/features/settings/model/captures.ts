/**
 * How Settings words capture health beyond each account: what X changed, requests tide doesn't know, how long raw
 * captures are kept, and rebuilds and restores.
 * @stability unstable
 * @since 0.0.1
 */
import type { Rebuild } from "@envoyos/tide-domain/capture/Rebuild"

/**
 * How long raw captures can be kept, as Settings offers it: forever first, the default.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const RETENTIONS: ReadonlyArray<{ readonly days: number | null; readonly label: string }> = [
  { days: null, label: "Forever" },
  { days: 365, label: "A year" },
  { days: 90, label: "90 days" },
  { days: 30, label: "30 days" }
]

/**
 * A retention as said: "Forever", "90 days", or the days when Settings doesn't offer it ("45 days").
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const retentionWords = (days: number | null): string =>
  RETENTIONS.find((each) => each.days === days)?.label ?? `${days} days`

/**
 * Whether keeping raw captures for `to` days keeps less than `from` (`null` is forever), so older ones get deleted.
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export const retentionShortens = (from: number | null, to: number | null): boolean =>
  to !== null && (from === null || to < from)

/**
 * What a shorter retention deletes, as the confirmation says it.
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const retentionLossWords = (days: number): string =>
  `Captures older than ${days} days are deleted at the next cleanup, with their stored files. That includes batches ` +
  `that couldn't be read yet, which can't be rebuilt after. History already read stays.`

/**
 * What a rebuild read, as a sentence: "120 of 300 captures read, 2 failed." or a dry run's sample.
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const rebuildWords = (rebuild: Pick<Rebuild, "dryRun" | "done" | "total" | "failed" | "status">): string => {
  const read = `${rebuild.done} of ${rebuild.total} ${rebuild.total === 1 ? "capture" : "captures"} ${
    rebuild.dryRun ? "tried" : "read"
  }`
  const failed = rebuild.failed === 0 ? "" : `, ${rebuild.failed} failed`

  return `${read}${failed}.`
}

/**
 * What a dry run found, as a sentence: the rows it would add and change in the tables it touched, and the failures
 * before and after. "Would add 120 posts and 30 people, change 4 posts. Failures: 643 now, 0 after."
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const reportWords = (report: NonNullable<Rebuild["report"]>): string => {
  const tables = Object.entries(report.tables)
  const added = tables.filter(([, change]) => change.added > 0).map(([name, change]) => `${change.added} ${name}`)
  const changed = tables.filter(([, change]) => change.changed > 0).map(([name, change]) => `${change.changed} ${name}`)

  const parts = [
    added.length === 0 ? null : `add ${added.join(", ")}`,
    changed.length === 0 ? null : `change ${changed.join(", ")}`
  ].filter((part) => part !== null)
  const would = parts.length === 0 ? "Would change nothing." : `Would ${parts.join(" and ")}.`

  return `${would} Failures: ${report.failuresBefore} now, ${report.failuresAfter} after.`
}

/**
 * What a restore found and did, as a sentence: "Found 300 stored batches: restored 120, 180 were already here." with
 * the copies and the batches it couldn't read when there were any.
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const restoreWords = (report: NonNullable<Rebuild["restore"]>): string => {
  const found = `Found ${report.objects} stored ${report.objects === 1 ? "batch" : "batches"}`
  if (report.objects === 0) return `${found}.`

  const parts = [
    `restored ${report.restored}`,
    report.present === 0 ? null : `${report.present} ${report.present === 1 ? "was" : "were"} already here`,
    report.copied === 0 ? null : `${report.copied} copied`,
    report.broken === 0 ? null : `${report.broken} couldn't be read`
  ].filter((part) => part !== null)

  return `${found}: ${parts.join(", ")}.`
}
