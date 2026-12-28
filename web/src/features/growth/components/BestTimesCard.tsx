/**
 * The card with the week's heatmap of when to post, and what it was made from.
 * @stability unstable
 * @since 0.0.1
 */
import { type BestTimesGrid, bestTimesOf } from "@envoyos/tide-domain/results/BestTimes"
import { zoneName } from "@envoyos/tide-ui/format"
import { ClockIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { WeekHeatmap } from "@envoyos/tide-ui/tide/charts/week-heatmap"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo } from "react"

import { basisCaption, bestTimeWords } from "../model/bestTimes.ts"
import { CardEmpty } from "./CardEmpty.tsx"
import { DataCard } from "./DataCard.tsx"

const ICON = <ClockIcon />

// The shape the skeleton is measured from: a full week of hours.
const SAMPLE: BestTimesGrid = {
  basis: "posts",
  timeZone: "UTC",
  cells: Array.from({ length: 168 }, (_, index) => ({
    weekday: Math.floor(index / 24),
    hour: index % 24,
    activity: 0.5
  }))
}

function Body({ grid }: { readonly grid: BestTimesGrid }) {
  const best = useMemo(() => bestTimesOf(grid.cells, { count: 3, gapHours: 3 }), [grid.cells])
  const caption = basisCaption(grid.basis)
  if (caption === null) {
    return (
      <CardEmpty
        icon={ICON}
        title="No timing data yet"
        description="Open X analytics or publish 20 posts to see your best times."
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <WeekHeatmap slots={grid.cells} best={best} label="How good each hour of the week is to post" />
      <p className="text-[13px] leading-[18px] text-fg-muted">{caption}.</p>
    </div>
  )
}

/**
 * When to post, hour by hour across the week (in the user's time zone): from the account's own posts weighted by when
 * its followers are active, or from its followers alone until it has posted enough. The best three hours are
 * numbered, the best one is the card's line, and a caption says what it was made from.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function BestTimesCard({ grid, onRetry }: {
  readonly grid: AsyncResult.AsyncResult<BestTimesGrid, unknown>
  readonly onRetry: () => void
}) {
  const data = AsyncResult.isSuccess(grid) ? grid.value : undefined
  const render = useCallback((shown: BestTimesGrid) => <Body grid={shown} />, [])
  const best = data === undefined || data.basis === "none" ?
    null :
    bestTimeWords(bestTimesOf(data.cells, { count: 1, gapHours: 3 }))
  return (
    <DataCard
      title="Best times to post"
      line={best === null ? "Hour by hour across the week" : `Best: ${best}, in ${zoneName(data?.timeZone ?? "UTC")}`}
    >
      {AsyncResult.isFailure(grid) ?
        <LoadProblem onRetry={onRetry}>Couldn't load your best times.</LoadProblem> :
        <Skeleton data={data} sample={SAMPLE} label="Loading your best times">{render}</Skeleton>}
    </DataCard>
  )
}
