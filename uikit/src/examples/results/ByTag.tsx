import { LiftBars, type LiftRow } from "@envoyos/tide-ui/tide/charts/lift-bars"

// By tag: groups with three posts or more against the median, then those with too few, grayed out.
const BY_TAG: ReadonlyArray<LiftRow> = [
  { key: "howto", label: "How-to", lift: 1.6, detail: "5 posts" },
  { key: "take", label: "Take", lift: 1.1, detail: "9 posts" },
  { key: "list", label: "List", lift: 0.7, detail: "4 posts" },
  { key: "story", label: "Story", lift: null, detail: "2 posts" },
  { key: "meme", label: "Meme", lift: null, detail: "1 post" }
]

export default function ByTag() {
  return (
    <div className="flex flex-col gap-1.5 w-full max-w-[520px] rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
      <h3 className="text-[13px] leading-[18px] font-semibold text-fg-muted">Format</h3>
      <LiftBars rows={BY_TAG} label="Example impressions by format against your median" className="-mx-2" />
    </div>
  )
}
