import { useCallback, useMemo, useState } from "react"

import { DonutChart, type DonutSegment } from "@envoyos/tide-ui/donut-chart"
import { GlobeIcon, LinkIcon, MailIcon, SearchIcon, Share2Icon } from "@envoyos/tide-ui/icons"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"

const SEGMENTS: ReadonlyArray<DonutSegment> = [
  {
    key: "search",
    label: "Search",
    value: 18_400,
    color: "accent",
    icon: <SearchIcon aria-hidden="true" className="size-5 text-fg-muted" />
  },
  {
    key: "direct",
    label: "Direct",
    value: 12_900,
    color: "sky",
    icon: <GlobeIcon aria-hidden="true" className="size-5 text-fg-muted" />
  },
  {
    key: "social",
    label: "Social",
    value: 7_300,
    color: "leaf",
    icon: <Share2Icon aria-hidden="true" className="size-5 text-fg-muted" />
  },
  {
    key: "referral",
    label: "Referral",
    value: 4_100,
    color: "sun",
    icon: <LinkIcon aria-hidden="true" className="size-5 text-fg-muted" />
  },
  {
    key: "email",
    label: "Email",
    value: 2_200,
    color: "ember",
    icon: <MailIcon aria-hidden="true" className="size-5 text-fg-muted" />
  }
]

// Each source's share drifts a little with the range, so switching it moves the ring.
const RANGE_KEYS = ["7d", "30d", "90d"] as const

type Range = (typeof RANGE_KEYS)[number]

const RANGES: Record<Range, { readonly label: string; readonly scale: ReadonlyArray<number> }> = {
  "7d": { label: "7 days", scale: [0.22, 0.27, 0.3, 0.2, 0.31] },
  "30d": { label: "30 days", scale: [1, 1, 1, 1, 1] },
  "90d": { label: "90 days", scale: [3.1, 2.7, 3.6, 2.4, 3.3] }
}

const isRange = (value: string | null): value is Range => value !== null && value in RANGES

const formatVisits = (value: number) => value.toLocaleString()

export default function TrafficSources() {
  const [range, setRange] = useState<Range>("30d")
  const change = useCallback((next: string | null) => {
    if (isRange(next)) {
      setRange(next)
    }
  }, [])
  const segments = useMemo(
    () =>
      SEGMENTS.map((segment, index) => ({
        ...segment,
        value: Math.round(segment.value * (RANGES[range].scale[index] ?? 1))
      })),
    [range]
  )
  return (
    <div className="flex w-full max-w-[560px] flex-col items-center gap-6">
      <SegmentedControl value={range} onValueChange={change} aria-label="Range">
        {RANGE_KEYS.map((key) => (
          <SegmentedControlItem key={key} value={key}>
            {RANGES[key].label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <DonutChart
        segments={segments}
        label={`Visits in the last ${RANGES[range].label} by source`}
        centerLabel="Visits"
        format={formatVisits}
        className="w-full"
      />
    </div>
  )
}
