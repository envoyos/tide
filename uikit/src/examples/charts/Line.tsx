import { useCallback, useMemo, useState } from "react"

import { Chart, ChartCard, type ChartSeries } from "@envoyos/tide-ui/chart"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"

import { TRAFFIC } from "../../docs/samples/team.ts"

const MONTH_LABELS = TRAFFIC.map((month) => month.month)

const DEVICE_KEYS = ["all", "desktop", "mobile"] as const

type Device = (typeof DEVICE_KEYS)[number]

const DEVICES: Record<Device, string> = { all: "All", desktop: "Desktop", mobile: "Mobile" }

const isDevice = (value: string | null): value is Device => value !== null && value in DEVICES

const formatNumber = (value: number) => value.toLocaleString()

const DEVICE_SERIES: ReadonlyArray<ChartSeries> = [
  {
    key: "desktop",
    label: "Desktop",
    values: TRAFFIC.map((month) => Math.round(month.visitors * 0.58)),
    color: "accent"
  },
  {
    key: "mobile",
    label: "Mobile",
    values: TRAFFIC.map((month) => Math.round(month.visitors * 0.42)),
    color: "sky"
  }
]

export default function Line() {
  const [device, setDevice] = useState<Device>("all")
  const change = useCallback((next: string | null) => {
    if (isDevice(next)) {
      setDevice(next)
    }
  }, [])
  const series = useMemo(
    () => (device === "all" ? DEVICE_SERIES : DEVICE_SERIES.filter((line) => line.key === device)),
    [device]
  )
  const total = series.reduce((sum, line) => sum + (line.values.at(-1) ?? 0), 0)
  const before = series.reduce((sum, line) => sum + (line.values.at(-2) ?? 0), 0)
  const growth = before === 0 ? 0 : ((total - before) / before) * 100
  const picker = useMemo(
    () => (
      <SegmentedControl value={device} onValueChange={change} aria-label="Device">
        {DEVICE_KEYS.map((key) => (
          <SegmentedControlItem key={key} value={key}>
            {DEVICES[key]}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    ),
    [change, device]
  )
  return (
    <ChartCard
      title="Visitors in December"
      value={formatNumber(total)}
      delta={`${growth >= 0 ? "+" : "−"}${Math.abs(growth).toFixed(1)}%`}
      trend={growth >= 0 ? "up" : "down"}
      actions={picker}
    >
      <Chart
        type="line"
        labels={MONTH_LABELS}
        series={series}
        label={`${DEVICES[device]} visitors per month, last 12 months`}
        format={formatNumber}
      />
    </ChartCard>
  )
}
