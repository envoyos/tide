import { useCallback, useState } from "react"

import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { TimeChart as Chart, type TimeRange } from "@envoyos/tide-ui/tide/charts/time-chart"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"

type State = "ready" | "loading" | "empty" | "error"

const STATES: ReadonlyArray<readonly [State, string]> = [
  ["ready", "Ready"],
  ["loading", "Loading"],
  ["empty", "Empty"],
  ["error", "Error"]
]

const DAY_LABEL = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" })
const DAY_TICK = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" })
const START = Date.UTC(2026, 9, 1)

const FOLLOWERS = Array.from({ length: 60 }, (_, index) => {
  const at = new Date(START + index * 86_400_000)
  const jump = index === 22 ? 60 : index === 41 ? 90 : 0
  return { index, at, value: 2_400 + index * 9 + Math.round(Math.sin(index) * 6), jump }
}).reduce<Array<{ value: number; label: string; tick: string; marker?: string }>>((points, day) => {
  const previous = points.at(-1)?.value ?? day.value
  const value = points.length === 0 ? day.value : previous + 9 + day.jump + Math.round(Math.sin(day.index) * 6)
  points.push({
    value,
    label: DAY_LABEL.format(day.at),
    tick: DAY_TICK.format(day.at),
    ...(day.jump > 0 ? { marker: "A post that brought follows (+14 follows)" } : {})
  })
  return points
}, [])

const RANGES: ReadonlyArray<TimeRange> = [
  { id: "7D", description: "Past 7 days", points: FOLLOWERS.slice(-7) },
  { id: "30D", description: "Past 30 days", points: FOLLOWERS.slice(-30) },
  { id: "90D", description: "Past 90 days", points: FOLLOWERS }
]

const NO_RANGES: ReadonlyArray<TimeRange> = [{ id: "90D", description: "Past 90 days", points: [] }]
const EMPTY = { title: "Your followers chart starts here", line: "A point lands each day tide sees your profile." }

export default function TimeChart() {
  const [state, setState] = useState<State>("ready")
  const change = useCallback((next: string | null) => {
    const picked = STATES.find(([value]) => value === next)
    if (picked !== undefined) setState(picked[0])
  }, [])
  const retry = useCallback(() => setState("ready"), [])
  return (
    <div className="flex w-full max-w-[720px] flex-col gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        {/* Scrolls sideways on a narrow phone instead of being cut off. */}
        <div className="-m-1 max-w-[calc(100%+8px)] shrink-0 overflow-x-auto overscroll-x-contain p-1">
          <SegmentedControl size="sm" value={state} onValueChange={change} aria-label="State">
            {STATES.map(([value, words]) => (
              <SegmentedControlItem key={value} value={value}>{words}</SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        <span className="ms-auto inline-flex h-6 items-center rounded-full bg-pill px-2.5 text-[12px] font-medium text-fg-muted">
          Example data
        </span>
      </div>
      <div className="rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
        {state === "error" ?
          <LoadProblem onRetry={retry}>Couldn't load your follower growth.</LoadProblem> :
          state === "loading" ?
          <Chart title="Followers" ranges={RANGES} loading /> :
          (
            <Chart
              title="Followers"
              ranges={state === "empty" ? NO_RANGES : RANGES}
              defaultRange="30D"
              empty={EMPTY}
            />
          )}
      </div>
    </div>
  )
}
