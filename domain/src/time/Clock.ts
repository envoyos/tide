/**
 * The owner's clock: 24-hour ("21:30") or 12-hour ("9:30 PM"), and a time of day written on it. The web app, Ask and
 * Telegram all write times through {@link clockText}, so one evening reads the same everywhere.
 *
 * @since 0.1.0
 */
import * as Schema from "effect/Schema"

/**
 * The clock the owner reads times on: `"h23"` reads "21:30", `"h12"` reads "9:30 PM".
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Clock = Schema.Literals(["h23", "h12"])

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Clock = typeof Clock.Type

/**
 * The clock until the owner picks one: 24-hour.
 *
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const DEFAULT_CLOCK: Clock = "h23"

const DAY_MINUTES = 1440

const pad = (value: number) => String(value).padStart(2, "0")

/**
 * `minutes` after midnight on `clock`: 570 is "09:30" or "9:30 AM", and 1440 wraps to "00:00". With `hourOnly`, "09:00"
 * or "9 AM", as a time axis labels its hours.
 *
 * **Example** (One time on both clocks)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { clockText } from "@envoyos/tide-domain/time/Clock"
 *
 * assert.strictEqual(clockText(1290, "h23"), "21:30")
 * assert.strictEqual(clockText(1290, "h12"), "9:30 PM")
 * ```
 *
 * @stability unstable
 * @category rendering
 * @since 0.1.0
 */
export const clockText = (minutes: number, clock: Clock, options?: { readonly hourOnly?: boolean }): string => {
  const wrapped = (Math.floor(minutes) % DAY_MINUTES + DAY_MINUTES) % DAY_MINUTES
  const hour = Math.floor(wrapped / 60)
  const minute = pad(wrapped % 60)
  const hourOnly = options?.hourOnly === true
  if (clock === "h23") return `${pad(hour)}:${hourOnly ? "00" : minute}`
  const onDial = hour % 12 === 0 ? 12 : hour % 12
  const half = hour < 12 ? "AM" : "PM"
  return hourOnly ? `${onDial} ${half}` : `${onDial}:${minute} ${half}`
}
