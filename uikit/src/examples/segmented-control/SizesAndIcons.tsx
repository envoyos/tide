import { GlobeIcon, LayoutGridIcon, ListIcon } from "@envoyos/tide-ui/icons"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"

export default function SizesAndIcons() {
  return (
    <>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <SegmentedControl size="sm" defaultValue="list" aria-label="Layout">
            <SegmentedControlItem value="list" aria-label="List">
              <ListIcon aria-hidden="true" />
            </SegmentedControlItem>
            <SegmentedControlItem value="grid" aria-label="Grid">
              <LayoutGridIcon aria-hidden="true" />
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">sm</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <SegmentedControl defaultValue="all" aria-label="Workspace">
            <SegmentedControlItem value="all">
              <GlobeIcon aria-hidden="true" />
              All
            </SegmentedControlItem>
            <SegmentedControlItem value="personal">Personal</SegmentedControlItem>
            <SegmentedControlItem value="team">Team</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">md</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <SegmentedControl size="lg" defaultValue="month" aria-label="Period">
            <SegmentedControlItem value="week">Week</SegmentedControlItem>
            <SegmentedControlItem value="month">Month</SegmentedControlItem>
            <SegmentedControlItem value="all">All time</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">lg</span>
      </div>
    </>
  )
}
