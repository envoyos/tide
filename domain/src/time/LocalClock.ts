/**
 * The user's clock: the calendar day, its bounds and the wall time at an instant, in their time zone. Every rule that
 * reads the user's clock reads it here, so they agree. A zone the runtime doesn't know reads as UTC.
 *
 * @since 0.1.0
 */
import * as DateTime from "effect/DateTime"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"

import { type Clock, clockText } from "./Clock.ts"

const isCalendarDay = (day: string): boolean => {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number]
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const length = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0
  return year >= 1 && month >= 1 && month <= 12 && date >= 1 && date <= length
}

/**
 * A day as `YYYY-MM-DD`, in the user's time zone: a real calendar day, so `2026-02-30` is refused rather than read as
 * March 2nd. Days before 1970 are allowed: a week holding the epoch starts in 1969.
 *
 * **Example** (A calendar day)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import * as Schema from "effect/Schema"
 * import { Day } from "@envoyos/tide-domain/time/LocalClock"
 *
 * assert.isTrue(Schema.is(Day)("2028-02-29"))
 * assert.isFalse(Schema.is(Day)("2026-02-30"))
 * ```
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Day = Schema.String.check(
  Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/),
  Schema.makeFilter((day) => isCalendarDay(day) || "a calendar day")
).pipe(Schema.brand("Day"), Schema.annotate({ identifier: "@envoyos/tide-domain/time/LocalClock/Day" }))

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Day = typeof Day.Type

const utc = DateTime.zoneMakeOffset(0)

const zoneOf = (timeZone: string): DateTime.TimeZone => Option.getOrElse(DateTime.zoneMakeNamed(timeZone), () => utc)

const pad = (value: number) => String(value).padStart(2, "0")

/**
 * `at` on the user's clock in `timeZone`.
 *
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const zonedOf = (at: DateTime.DateTime.Input, timeZone: string): DateTime.Zoned =>
  DateTime.makeZonedUnsafe(at, { timeZone: zoneOf(timeZone) })

/**
 * The parts of `at` on the user's clock in `timeZone`: year to millisecond, and the weekday (0 is Sunday).
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const partsOf = (at: DateTime.DateTime.Input, timeZone: string): DateTime.DateTime.PartsWithWeekday =>
  DateTime.toParts(zonedOf(at, timeZone))

/**
 * The day `at` falls on in `timeZone`.
 *
 * **Example** (An unknown zone reads as UTC)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { dayOf } from "@envoyos/tide-domain/time/LocalClock"
 *
 * const at = Date.parse("2026-12-09T20:00:00Z")
 * assert.strictEqual(dayOf(at, "Asia/Kolkata"), "2026-12-10")
 * assert.strictEqual(dayOf(at, "Not/AZone"), "2026-12-09")
 * ```
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const dayOf = (at: DateTime.DateTime.Input, timeZone: string): Day => {
  const parts = partsOf(at, timeZone)
  // Read from a real date, so always a calendar day.
  return Day.make(`${parts.year}-${pad(parts.month)}-${pad(parts.day)}`, { disableChecks: true })
}

/**
 * The calendar day before `day`.
 *
 * **Example** (Across a month)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { Day, dayBeforeOf } from "@envoyos/tide-domain/time/LocalClock"
 *
 * assert.strictEqual(dayBeforeOf(Day.make("2026-03-01")), "2026-02-28")
 * ```
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const dayBeforeOf = (day: Day): Day => dayOf(Date.parse(`${day}T12:00:00Z`) - 86_400_000, "UTC")

/**
 * `day` at `hour` (0 to 23) on the user's clock in `timeZone`; an hour past 23 runs into the next days.
 *
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const zonedAt = (day: Day, hour: number, timeZone: string): DateTime.Zoned => {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number]
  return DateTime.makeZonedUnsafe(
    { year, month, day: date, hour, minute: 0, second: 0, millisecond: 0 },
    { timeZone: zoneOf(timeZone), adjustForTimeZone: true }
  )
}

/**
 * When `day` starts and ends in `timeZone`, as epoch milliseconds (its end is the next day's start).
 *
 * **Example** (A day in Kolkata)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { boundsOf, Day } from "@envoyos/tide-domain/time/LocalClock"
 *
 * const { start } = boundsOf(Day.make("2026-12-07"), "Asia/Kolkata")
 * assert.strictEqual(new Date(start).toISOString(), "2026-12-06T18:30:00.000Z")
 * ```
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const boundsOf = (day: Day, timeZone: string): { readonly start: number; readonly end: number } => ({
  start: zonedAt(day, 0, timeZone).epochMilliseconds,
  end: zonedAt(day, 24, timeZone).epochMilliseconds
})

/**
 * The wall time of `at` in `timeZone`, as `HH:MM` on the 24-hour clock.
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const wallTimeOf = (at: DateTime.DateTime.Input, timeZone: string): string => {
  const parts = partsOf(at, timeZone)
  return `${pad(parts.hour)}:${pad(parts.minute)}`
}

/**
 * The wall time of `at` in `timeZone`, written on the owner's `clock` for people to read: "21:30" or "9:30 PM". Server
 * text (Telegram, notifications, briefs) writes times through this, so it matches the web app.
 *
 * @stability unstable
 * @category rendering
 * @since 0.1.0
 */
export const clockTimeOf = (at: DateTime.DateTime.Input, timeZone: string, clock: Clock): string => {
  const parts = partsOf(at, timeZone)
  return clockText(parts.hour * 60 + parts.minute, clock)
}

/**
 * Whether the user's clock has passed `time` (`HH:MM`) on its day.
 *
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const hasPassed = (at: DateTime.DateTime.Input, timeZone: string, time: string): boolean =>
  wallTimeOf(at, timeZone) >= time

/**
 * The next time the user's clock reads `time` (`HH:MM`) after `at`.
 *
 * **Example** (08:00 in Kolkata after 01:30 there)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import * as DateTime from "effect/DateTime"
 * import { nextAt } from "@envoyos/tide-domain/time/LocalClock"
 *
 * const next = nextAt(DateTime.makeUnsafe("2026-12-09T20:00:00Z"), "Asia/Kolkata", "08:00")
 * assert.strictEqual(DateTime.formatIso(next), "2026-12-10T02:30:00.000Z")
 * ```
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const nextAt = (at: DateTime.DateTime.Input, timeZone: string, time: string): DateTime.Utc => {
  const [hour = 0, minute = 0] = time.split(":").map(Number)
  const local = zonedOf(at, timeZone)
  const today = DateTime.setParts(local, { hour, minute, second: 0, millisecond: 0 })
  return DateTime.toUtc(DateTime.isGreaterThan(today, local) ? today : DateTime.add(today, { days: 1 }))
}
