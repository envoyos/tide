// Adapted from calendarcn (src/lib/time-zones.ts), MIT License, Copyright (c) 2026 Victor Nogueira.
// https://github.com/vmnog/calendarcn

import { TZDate } from "@date-fns/tz"

const DAY_MS = 86_400_000

const formatters = new Map<string, Intl.DateTimeFormat>()

const offsetFormatter = (timeZone: string): Intl.DateTimeFormat => {
  const cached = formatters.get(timeZone)
  if (cached) return cached
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
  formatters.set(timeZone, formatter)
  return formatter
}

/** The offset of `timeZone` from UTC at `date`, in minutes: 330 for Kolkata. */
export const offsetMinutes = (date: Date, timeZone: string): number => {
  const name = offsetFormatter(timeZone).formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? ""
  // "GMT+05:30", "GMT-03:00", or "GMT" for UTC itself
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name)
  if (!match) return 0
  const minutes = Number(match[2]) * 60 + Number(match[3])
  return match[1] === "-" ? -minutes : minutes
}

const wallClockOf = (date: Date, timeZone: string): number => date.getTime() + offsetMinutes(date, timeZone) * 60_000

const zoneOf = (timeZone: string | undefined): string => timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone

/**
 * A time on the calendar's clock: a Date whose local time (`getHours()`, date-fns `format`) reads that clock. It is held
 * in UTC, which has no clock changes, so it reads any time the clock can show, even one the browser's own zone skips,
 * and every day is 24 hours long. It names no instant by itself: `fromWallClock` finds that.
 */
export const wallTime = (year: number, month: number, day: number, minutes = 0): Date =>
  new TZDate(year, month, day, 0, minutes, "UTC")

/** The day `date` reads by its local time, as midnight on the calendar's clock. */
export const wallDay = (date: Date): Date => wallTime(date.getFullYear(), date.getMonth(), date.getDate())

/** `date`'s time value (`getTime()`), as the time on the calendar's clock it came from. */
export const wallTimeAt = (time: number): Date => new TZDate(time, "UTC")

/** What a clock in `timeZone` (the viewer's without one) reads at the instant `date`. */
export const toWallClock = (date: Date, timeZone?: string): Date => wallTimeAt(wallClockOf(date, zoneOf(timeZone)))

/**
 * The instant a clock in `timeZone` (the viewer's without one) reads the local time of `date`: the inverse of
 * `toWallClock`. A time the zone's clocks skip lands after the gap. One they show twice is the first of the two, or the
 * one on the same side of the change as `from`, the instant it was moved from.
 */
export const fromWallClock = (date: Date, timeZone?: string, from?: number): Date => {
  const zone = zoneOf(timeZone)
  const wall = Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  )
  // The offsets a day before and a day after: each one that reads back as `wall` gives an instant
  const before = offsetMinutes(new Date(wall - DAY_MS), zone)
  const after = offsetMinutes(new Date(wall + DAY_MS), zone)
  const instants = [before, after]
    .map((offset) => wall - offset * 60_000)
    .filter((instant) => wallClockOf(new Date(instant), zone) === wall)
  if (instants.length === 0) return new Date(wall - before * 60_000)
  const kept = from === undefined ? undefined : wall - offsetMinutes(new Date(from), zone) * 60_000
  return new Date(kept !== undefined && instants.includes(kept) ? kept : Math.min(...instants))
}
