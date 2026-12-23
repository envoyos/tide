// Reading a best times grid at a moment: how good an hour is, and the best few hours of the days ahead.
import { bestSlotsOn, type BestTimesGrid } from "@envoyos/tide-domain/results/BestTimes"
import type { QuietHours } from "@envoyos/tide-domain/settings/Settings"
import { dayOf, partsOf } from "@envoyos/tide-domain/time/LocalClock"

const DAY = 86_400_000

/** How good the hour holding `at` is to post, 0 to 1, from the grid (in its own time zone). */
export const activityAt = (grid: BestTimesGrid, at: number): number => {
  const { hour, weekDay } = partsOf(at, grid.timeZone)
  return grid.cells[weekDay * 24 + hour]?.activity ?? 0
}

/** The best three hours left today and the best three tomorrow, outside quiet hours, in time order. */
export const nextBestSlots = (
  grid: BestTimesGrid,
  now: number,
  quietHours: QuietHours | null
): ReadonlyArray<{ readonly at: number; readonly activity: number }> =>
  [now, now + DAY].flatMap((at) =>
    bestSlotsOn(grid, dayOf(at, grid.timeZone), { from: now, quietHours, count: 3, gapHours: 2 })
  )
