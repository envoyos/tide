/**
 * One post's story as the detail screen tells it: a figure over the hours since posting as chart ranges, and how the
 * post compares with the account's median.
 * @stability unstable
 * @since 0.0.1
 */
import { type AnalyticsPoint, CHECKPOINT_DELAY_MS } from "@envoyos/tide-domain/results/Results"
import { numbers } from "@envoyos/tide-ui/format"
import type { TimeRange } from "@envoyos/tide-ui/tide/charts/time-chart"

import { type Metric, metricOf } from "./table.ts"

const HOUR = 3_600_000

/**
 * The figures the post's chart switches between, with their names.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const STORY_METRICS: ReadonlyArray<readonly [Metric | "impressions", string]> = [
  ["impressions", "Impressions"],
  ["engagements", "Engagements"],
  ["profileVisits", "Profile visits"],
  ["follows", "Follows"],
  ["likes", "Likes"],
  ["replies", "Replies"],
  ["reposts", "Reposts"],
  ["bookmarks", "Bookmarks"],
  ["linkClicks", "Link clicks"]
]

/**
 * Time since posting, as the axis says it: "45m", "6h", "3d".
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const sinceWords = (ms: number): string => {
  if (ms < HOUR) return `${Math.max(0, Math.round(ms / 60_000))}m`
  if (ms < 48 * HOUR) return `${Math.round(ms / HOUR)}h`

  return `${Math.round(ms / (24 * HOUR))}d`
}

/**
 * `metric` over time as the chart's ranges: from posting (at zero) through every analytics capture. The first day and
 * the first three days are offered when the post is older than them; everything always, as "All".
 * @stability unstable
 * @category transforming
 * @since 0.0.1
 */
export const storyRanges = (
  analytics: ReadonlyArray<AnalyticsPoint>,
  metric: Metric | "impressions",
  postedAt: number,
  timeZone: string
): ReadonlyArray<TimeRange> => {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  })
  const points = [
    { after: 0, at: 0, value: 0, label: `Posted, ${format.format(new Date(postedAt))}`, tick: "0h" },
    ...analytics.map((point) => {
      const after = point.at.epochMilliseconds - postedAt
      return {
        after,
        // Hours in: captures come at uneven times, and the axis keeps them apart by how long it was.
        at: after / HOUR,
        value: metricOf(point, metric) ?? 0,
        label: `${format.format(new Date(point.at.epochMilliseconds))}, ${sinceWords(after)} in`,
        tick: sinceWords(after)
      }
    })
  ]
  const age = points.at(-1)?.after ?? 0
  const upTo = (hours: number) =>
    points.filter((point) => point.after <= hours * HOUR).map(({ after: _, ...rest }) => rest)
  return [
    ...(age > 24 * HOUR && upTo(24).length >= 2
      ? [{ id: "24H", description: "First 24 hours", points: upTo(24) }]
      : []),
    ...(age > 72 * HOUR && upTo(72).length >= 2 ? [{ id: "72H", description: "First 3 days", points: upTo(72) }] : []),
    { id: "All", description: "Since it went out", points: points.map(({ after: _, ...rest }) => rest) }
  ]
}

/**
 * Impressions against the account's median: "2.4 times your median", "Half your median", "About your median".
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const againstMedian = (impressions: number | null, median: number): string | null => {
  if (impressions === null || median <= 0) return null

  const ratio = impressions / median
  if (ratio >= 0.9 && ratio <= 1.1) return "About your median"
  if (ratio > 1) return `${numbers.number(ratio, { fractionDigits: 1 })} times your median`

  return `${Math.round(ratio * 100)}% of your median`
}

/**
 * A checkpoint's figure: impressions near a mark, labelled with when the capture was really taken when it came late.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Checkpoint {
  readonly label: string
  readonly impressions: number | null
  readonly detail: string
}

/**
 * The post's impressions at each mark (hours after posting), from the first capture at or after it. A capture more than
 * 12 hours late is labelled with its own age; one already shown for an earlier mark is not shown again.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const checkpoints = (
  analytics: ReadonlyArray<AnalyticsPoint>,
  postedAt: number,
  marks: ReadonlyArray<number>
): ReadonlyArray<Checkpoint> => {
  const shown = new Set<AnalyticsPoint>()
  return marks.map((hours) => {
    const mark = postedAt + hours * HOUR
    const point = analytics.find((each) => each.at.epochMilliseconds >= mark)
    const missing = { label: `At ${hours}h`, impressions: null, detail: "Impressions" }
    if (point === undefined || shown.has(point)) return missing

    shown.add(point)
    const at = point.at.epochMilliseconds

    return at - mark <= CHECKPOINT_DELAY_MS ?
      { label: `At ${hours}h`, impressions: point.impressions, detail: "Impressions" } :
      {
        label: `At ${sinceWords(at - postedAt)}`,
        impressions: point.impressions,
        detail: `Impressions, first capture after ${hours}h`
      }
  })
}
