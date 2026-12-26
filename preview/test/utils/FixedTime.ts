// Screens and the preview world read the time from `Date`. Holding it at one moment keeps what they show the same on
// any day the suite runs.
import { vi } from "@effect/vitest"

/** The moment tests run at: a Tuesday noon in London, far from DST. */
export const NOW = Date.UTC(2026, 11, 8, 12)

/** Holds `Date` at `at` until `vi.useRealTimers()`. Timers still run in real time. */
export const holdDate = (at = NOW) => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(at)
}
