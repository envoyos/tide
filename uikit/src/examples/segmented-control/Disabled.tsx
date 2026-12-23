import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"

export default function Disabled() {
  return (
    <>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <SegmentedControl defaultValue="all" aria-label="Status, one disabled">
            <SegmentedControlItem value="all">All</SegmentedControlItem>
            <SegmentedControlItem value="active">Active</SegmentedControlItem>
            <SegmentedControlItem value="archived" disabled>
              Archived
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">one item</span>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="flex min-h-12 items-center justify-center">
          <SegmentedControl disabled defaultValue="all" aria-label="Status, disabled">
            <SegmentedControlItem value="all">All</SegmentedControlItem>
            <SegmentedControlItem value="active">Active</SegmentedControlItem>
          </SegmentedControl>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">whole control</span>
      </div>
    </>
  )
}
