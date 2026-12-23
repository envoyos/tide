import { useCallback, useMemo, useState } from "react"

import { Chart, ChartCard, type ChartSeries } from "@envoyos/tide-ui/chart"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"

import { TRAFFIC } from "../../docs/samples/team.ts"

const RANGE_KEYS = ["3M", "6M", "12M"] as const

type Range = (typeof RANGE_KEYS)[number]

const RANGES: Record<Range, number> = { "3M": 3, "6M": 6, "12M": 12 }

const isRange = (value: string | null): value is Range => value !== null && value in RANGES

const formatNumber = (value: number) => value.toLocaleString()

function RangePicker({
  value,
  onChange
}: {
  readonly value: Range
  readonly onChange: (value: Range) => void
}) {
  const change = useCallback(
    (next: string | null) => {
      if (isRange(next)) {
        onChange(next)
      }
    },
    [onChange]
  )
  return (
    <SegmentedControl value={value} onValueChange={change} aria-label="Range">
      {RANGE_KEYS.map((key) => (
        <SegmentedControlItem key={key} value={key}>
          {key}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}

export default function Area() {
  const [range, setRange] = useState<Range>("6M")
  const months = useMemo(() => TRAFFIC.slice(-RANGES[range]), [range])
  const previous = TRAFFIC.slice(-RANGES[range] * 2, -RANGES[range])
  const picker = useMemo(() => <RangePicker value={range} onChange={setRange} />, [range])
  const total = months.reduce((sum, month) => sum + month.visitors, 0)
  // A change needs a full earlier range to compare with. The sample has none before 12M, so that range shows no change.
  const before = previous.length === RANGES[range] ? previous.reduce((sum, month) => sum + month.visitors, 0) : null
  const change = before === null || before === 0 ? null : ((total - before) / before) * 100
  const labels = useMemo(() => months.map((month) => month.month), [months])
  const series = useMemo<ReadonlyArray<ChartSeries>>(
    () => [{ key: "visitors", label: "Visitors", values: months.map((month) => month.visitors) }],
    [months]
  )
  return (
    <ChartCard
      title="Visitors"
      value={total.toLocaleString()}
      {...(change === null ?
        {} :
        { delta: `${change >= 0 ? "+" : ""}${change.toFixed(1)}%`, trend: change >= 0 ? "up" : "down" })}
      actions={picker}
    >
      <Chart
        labels={labels}
        series={series}
        label={`Visitors per month, last ${range}`}
        format={formatNumber}
      />
    </ChartCard>
  )
}
