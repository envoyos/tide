/**
 * A clock that renders again on an interval.
 * @stability unstable
 * @since 0.0.1
 */
import { useState } from "react"
import { useInterval } from "usehooks-ts"

/**
 * Reads the current time in epoch milliseconds, again every `everyMs`: for countdowns and "5 minutes ago" that stay
 * true while shown.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useInterval(() => setNow(Date.now()), everyMs)
  return now
}
