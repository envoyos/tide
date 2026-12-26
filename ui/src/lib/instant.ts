/**
 * A point in time as callers hand it to the formatters.
 * @stability unstable
 * @since 0.1.0
 */

/**
 * A point in time, as Unix milliseconds or a `Date`.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export type Instant = number | Date

/**
 * The instant in Unix milliseconds, `NaN` when it is invalid. The `Date` range is ±8.64e15 ms: a finite instant outside
 * it would make `Intl` throw, so it counts as invalid.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const millisecondsOf = (at: Instant) => {
  const milliseconds = typeof at === "number" ? at : at.getTime()

  return Math.abs(milliseconds) > 8.64e15 ? Number.NaN : milliseconds
}
