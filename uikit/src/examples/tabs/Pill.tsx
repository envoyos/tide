import { useCallback, useState } from "react"

import { Tabs, TabsList, TabsPanel, TabsTab } from "@envoyos/tide-ui/tabs"
import { TextMorph } from "torph/react"

const RANGES = {
  day: { visitors: "1,284", change: "+4.2%", label: "since yesterday" },
  week: { visitors: "9,410", change: "+12.8%", label: "since last week" },
  month: { visitors: "38,902", change: "+21.5%", label: "since last month" },
  all: { visitors: "412,390", change: "+318%", label: "since launch" }
} as const

type Range = keyof typeof RANGES

const isRange = (value: unknown): value is Range => typeof value === "string" && value in RANGES

export default function Pill() {
  const [range, setRange] = useState<Range>("week")
  const change = useCallback((value: unknown) => {
    if (isRange(value)) {
      setRange(value)
    }
  }, [])
  const stats = RANGES[range]
  return (
    <Tabs value={range} onValueChange={change} className="flex flex-col items-center gap-4">
      <TabsList variant="pill" aria-label="Range">
        <TabsTab value="day">Day</TabsTab>
        <TabsTab value="week">Week</TabsTab>
        <TabsTab value="month">Month</TabsTab>
        <TabsTab value="year" disabled>
          Year
        </TabsTab>
        <TabsTab value="all">All time</TabsTab>
      </TabsList>
      {/* One panel that follows the selected tab, so the figures morph instead of swapping panels. */}
      <TabsPanel value={range} className="flex flex-col items-center gap-1">
        <span className="text-[13px] text-fg-muted">Visitors</span>
        <span className="text-[32px] leading-none font-semibold tracking-[-0.02em] tabular">
          <TextMorph>{stats.visitors}</TextMorph>
        </span>
        <span className="text-[13px] text-fg-muted">
          <span className="font-medium text-valid-fg">{stats.change}</span> {stats.label}
        </span>
      </TabsPanel>
    </Tabs>
  )
}
