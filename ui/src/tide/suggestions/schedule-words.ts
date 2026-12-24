// How scheduling names a time: by its day ("Today", "Tomorrow", "Mon 14") and the calendar's clock ("21:30", "9:30 PM").
import { clockText } from "@envoyos/tide-domain/time/Clock"
import { differenceInCalendarDays, format } from "date-fns"

import type { HourCycle } from "../../format.ts"
import { minutesOfDay } from "../calendar/layout.ts"

/** The day of `wall` as seen from `today` (both wall clocks): "Today", "Tomorrow", else "Mon 14". */
export const dayWords = (wall: Date, today: Date): string => {
  const days = differenceInCalendarDays(wall, today)
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : format(wall, "EEE d")
}

/** `wall` with its day, as seen from `today`: "Today, 21:30", or "Mon 14, 9:30 AM" on a 12-hour clock. */
export const whenWords = (wall: Date, today: Date, hourCycle: HourCycle): string =>
  `${dayWords(wall, today)}, ${clockText(minutesOfDay(wall), hourCycle)}`

/** The same inside a sentence: "today at 21:30", "on Mon 14 at 9:30 AM". */
export const whenPhrase = (wall: Date, today: Date, hourCycle: HourCycle): string => {
  const day = dayWords(wall, today)
  const named = day === "Today" || day === "Tomorrow" ? day.toLowerCase() : `on ${day}`
  return `${named} at ${clockText(minutesOfDay(wall), hourCycle)}`
}
