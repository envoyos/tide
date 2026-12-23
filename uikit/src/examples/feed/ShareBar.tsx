import { ShareBar as Bar, type SharePart } from "@envoyos/tide-ui/tide/charts/share-bar"

const PARTS: ReadonlyArray<SharePart> = [
  { key: "followed", label: "People you follow", value: 348, slot: 1 },
  { key: "recommended", label: "Picked by X", value: 560, slot: 2 },
  { key: "promoted", label: "Ads", value: 58, slot: 3 }
]

export default function ShareBar() {
  return (
    <div className="w-full max-w-[560px] rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
      <Bar parts={PARTS} label="Example posts in a For You" />
    </div>
  )
}
