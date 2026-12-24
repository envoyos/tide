/**
 * When each made-up account's audience is on X: busy mornings, lunch and evenings, quieter weekends, each account an
 * hour or two off the others. The mock API's heatmap and the times the preview's suggestions name both read it.
 * @stability unstable
 * @since 0.0.1
 */
import { TZDate } from "@date-fns/tz"

import type { CastAccount } from "./cast.ts"

const HOUR = 3_600_000

/**
 * Rates how active account `n`'s audience is at `hour` (0 to 23) on `weekday` (0, Sunday, to 6), from 0 to about 1.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const activityAt = (n: CastAccount["n"], weekday: number, hour: number): number => {
  const shift = n % 3
  const peak = (at: number, width: number) => Math.exp(-((hour - at - shift) ** 2) / (2 * width ** 2))
  const weekend = weekday === 0 || weekday === 6 ? 0.6 : 1

  return Math.round((0.08 + peak(8, 1.4) * 0.7 + peak(12.5, 1.2) * 0.55 + peak(20, 1.8)) * weekend * 100) / 100
}

/**
 * Finds the `skip`-th hour, counting from 0, at least an hour after `after` when account `n`'s audience peaks in
 * `timeZone`: its morning, lunch or evening. Times are epoch milliseconds, on the hour.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const nextPeak = (n: CastAccount["n"], after: number, timeZone: string, skip: number): number => {
  const activity = (at: number) => {
    const local = new TZDate(at, timeZone)
    return activityAt(n, local.getDay(), local.getHours())
  }

  let seen = 0
  for (let at = Math.ceil((after + HOUR) / HOUR) * HOUR;; at += HOUR) {
    const here = activity(at)
    if (here > activity(at - HOUR) && here >= activity(at + HOUR) && seen++ === skip) return at
  }
}
