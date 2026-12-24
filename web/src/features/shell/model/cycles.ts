/**
 * When the agent's next cycle runs, as the palette's "Run a cycle" says it.
 * @stability unstable
 * @since 0.0.1
 */
import { wallTimeOf } from "@envoyos/tide-domain/time/LocalClock"

/**
 * Finds the next of the cycle times (`"HH:MM"`, local) after `now` in `timeZone`. Past the last one it gives the first,
 * for tomorrow. An empty list gives `null`.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const nextCycleTime = (cycleTimes: ReadonlyArray<string>, now: Date, timeZone: string): string | null => {
  if (cycleTimes.length === 0) return null

  const parts = wallTimeOf(now, timeZone)
  const sorted = [...cycleTimes].sort()

  return sorted.find((time) => time > parts) ?? sorted[0]!
}
