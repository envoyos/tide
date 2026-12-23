import {
  addDays,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  format,
  intervalToDuration,
  isSameDay,
  isSameYear
} from "date-fns"

import { toWallClock } from "./calendar/time-zone.ts"

/** A post's age the way X's byline writes it: "now", "42s", "5m", "3h", then "Dec 4", with the year once it differs. */
export const postAge = (at: Date, now: Date): string => {
  const seconds = differenceInSeconds(now, at)
  if (seconds < 5) {
    return "now"
  }
  if (seconds < 60) {
    return `${seconds}s`
  }
  const minutes = differenceInMinutes(now, at)
  if (minutes < 60) {
    return `${minutes}m`
  }
  const hours = differenceInHours(now, at)
  if (hours < 24) {
    return `${hours}h`
  }
  return format(at, isSameYear(at, now) ? "MMM d" : "MMM d, yyyy")
}

const DAY_MS = 86_400_000

/**
 * How long someone has waited for an answer, as a badge says it: "Waiting" for a moment, then "Waiting 12m",
 * "Waiting 5h" within a day, then whole days ("Waiting 2d").
 */
export const waitingWords = (since: Date, now: Date): string => {
  const days = Math.floor((now.getTime() - since.getTime()) / DAY_MS)
  if (days >= 1) return `Waiting ${days}d`
  const age = postAge(since, now)
  return age === "now" ? "Waiting" : `Waiting ${age}`
}

/** What is left until `end`, in its two largest units: "2d 4h", "3h 12m", "12m", "45s"; `null` once it has passed. */
export const timeLeft = (now: Date, end: Date): string | null => {
  if (end.getTime() <= now.getTime()) {
    return null
  }
  const days = differenceInDays(end, now)
  const { hours = 0, minutes = 0, seconds = 0 } = intervalToDuration({ start: addDays(now, days), end })
  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  return minutes > 0 ? `${minutes}m` : `${seconds}s`
}

const twoDigits = (value: number) => String(value).padStart(2, "0")

/** A media time as a player shows it: "0:05", "12:40", "1:02:03". */
export const clock = (totalSeconds: number): string => {
  const whole = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0
  const { hours = 0, minutes = 0, seconds = 0 } = intervalToDuration({ start: 0, end: whole * 1000 })
  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${twoDigits(seconds)}` : `${minutes}:${twoDigits(seconds)}`
}

/** `at` written with a date-fns `pattern` as a clock in `timeZone` reads it: "23:30" in Europe/London. */
export const formatInZone = (at: Date, pattern: string, timeZone: string): string =>
  format(toWallClock(at, timeZone), pattern)

/** Whether `at` and `now` fall on the same day in `timeZone`. */
export const isSameDayInZone = (at: Date, now: Date, timeZone: string): boolean =>
  isSameDay(toWallClock(at, timeZone), toWallClock(now, timeZone))
