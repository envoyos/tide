/**
 * The Niche card that lays the day's trends on a time line.
 * @stability unstable
 * @since 0.0.1
 */
import { TrendSeen } from "@envoyos/tide-domain/feeds/Feeds"
import { TrendingUpIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { TrendLanes } from "@envoyos/tide-ui/tide/feed/trend-lanes"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback } from "react"

import { lanesOf, ticksOf } from "../model/trends.ts"
import { CardEmpty } from "./CardEmpty.tsx"
import { DataCard } from "./DataCard.tsx"

const ICON = <TrendingUpIcon />
const HOUR = 3_600_000

// The shape the skeleton is measured from.
const SAMPLE: ReadonlyArray<TrendSeen> = ["A trend", "Another trend", "A third", "A fourth"].map((name, index) =>
  new TrendSeen({
    name,
    context: "Trending",
    promoted: false,
    firstSeenAt: DateTime.makeUnsafe((index + 2) * HOUR),
    lastSeenAt: DateTime.makeUnsafe((index + 12) * HOUR),
    bestPosition: index + 1,
    times: 4
  })
)

/**
 * The trends the account saw over the past day, each on the day's time line from first to last seen.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TrendsCard({
  trends,
  now,
  timeZone,
  onRetry
}: {
  readonly trends: AsyncResult.AsyncResult<ReadonlyArray<TrendSeen>, unknown>
  readonly now: number
  readonly timeZone: string
  readonly onRetry: () => void
}) {
  const render = useCallback(
    (shown: ReadonlyArray<TrendSeen>) =>
      shown.length === 0 ?
        <CardEmpty icon={ICON} title="Trends show up as X shows them to you" /> :
        <TrendLanes lanes={lanesOf(shown, now, 1, timeZone)} ticks={ticksOf(now, 1, timeZone)} />,
    [now, timeZone]
  )
  return (
    <DataCard title="Trends over the day" line="When each was on your screen, and its best place">
      {AsyncResult.isFailure(trends) ?
        <LoadProblem onRetry={onRetry}>Couldn't load your trends.</LoadProblem> :
        (
          <Skeleton
            data={AsyncResult.isSuccess(trends) ? trends.value : undefined}
            sample={SAMPLE}
            label="Loading trends"
          >
            {render}
          </Skeleton>
        )}
    </DataCard>
  )
}
