import { ChartFrame as Frame } from "@envoyos/tide-ui/tide/charts/time-chart"

export default function ChartFrame() {
  return (
    <div className="w-full max-w-[480px] rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
      <Frame height={160} title="The curve starts with the next capture" line="Example frame" />
    </div>
  )
}
