import { WeekHeatmap as Heatmap, type WeekSlot } from "@envoyos/tide-ui/tide/charts/week-heatmap"

const SLOTS: ReadonlyArray<WeekSlot> = Array.from({ length: 168 }, (_, index) => {
  const weekday = Math.floor(index / 24)
  const hour = index % 24
  const peak = (at: number, width: number) => Math.exp(-((hour - at) ** 2) / (2 * width ** 2))
  const weekend = weekday === 0 || weekday === 6 ? 0.6 : 1
  return { weekday, hour, activity: (0.08 + peak(8, 1.4) * 0.7 + peak(13, 1.2) * 0.5 + peak(21, 1.8)) * weekend }
})
const BEST = [{ weekday: 2, hour: 21 }, { weekday: 4, hour: 21 }, { weekday: 1, hour: 8 }]

export default function WeekHeatmap() {
  return (
    <div className="w-full max-w-[560px] rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
      <Heatmap slots={SLOTS} best={BEST} label="Example audience activity by hour" />
    </div>
  )
}
