/**
 * A post's counts as tide captured them over time, as the chart's series.
 * @stability unstable
 * @since 0.0.1
 */
import { TZDate } from "@date-fns/tz"
import type { MetricSnapshot } from "@envoyos/tide-domain/library/PostCard"
import { format } from "date-fns"

/**
 * The counts the chart can show, in its toggle's order.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const METRICS = [
  ["views", "Views"],
  ["likes", "Likes"],
  ["replies", "Replies"],
  ["reposts", "Reposts"],
  ["bookmarks", "Bookmarks"]
] as const

/**
 * One count the chart can show.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Metric = (typeof METRICS)[number][0]

/**
 * One point of a count.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface MetricPoint {
  readonly value: number
  readonly label: string
  readonly tick: string
}

const DAY = 86_400_000

/**
 * One series per count that was ever above zero, oldest sighting first; views only when X showed them. The axis
 * shows times when every sighting falls within two days, dates otherwise.
 * @stability unstable
 * @category transforming
 * @since 0.0.1
 */
export const metricSeries = (
  snapshots: ReadonlyArray<MetricSnapshot>,
  timeZone: string
): ReadonlyArray<{ readonly metric: Metric; readonly label: string; readonly points: ReadonlyArray<MetricPoint> }> =>
  METRICS.flatMap(([metric, label]) => {
    const first = snapshots[0]?.at.epochMilliseconds ?? 0
    const last = snapshots.at(-1)?.at.epochMilliseconds ?? 0
    const tick = last - first < 2 * DAY ? "HH:mm" : "MMM d"

    const points = snapshots.flatMap((snapshot): ReadonlyArray<MetricPoint> => {
      const value = snapshot[metric]
      if (value === null) return []

      const at = new TZDate(snapshot.at.epochMilliseconds, timeZone)

      return [{ value, label: format(at, "EEE, MMM d, HH:mm"), tick: format(at, tick) }]
    })

    return points.some((point) => point.value > 0) ? [{ metric, label, points }] : []
  })
