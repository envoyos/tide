import { LiftBars as Bars, type LiftRow } from "@envoyos/tide-ui/tide/charts/lift-bars"

const LIFTS: ReadonlyArray<LiftRow> = [
  { key: "video", label: "Video", lift: 2.2, detail: "4 posts" },
  { key: "image", label: "Images", lift: 1.3, detail: "6 posts" },
  { key: "text", label: "Text only", lift: 0.95, detail: "14 posts" },
  { key: "link", label: "Link card", lift: 0.45, detail: "3 posts" }
]

export default function LiftBars() {
  return (
    <div className="w-full max-w-[520px] rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
      <Bars rows={LIFTS} label="Impressions by media against your median" />
    </div>
  )
}
