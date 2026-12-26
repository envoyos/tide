/**
 * Lengths of time as words: what is left, how long someone waited, where a video is. `format.ts` exports them.
 * @stability unstable
 * @since 0.1.0
 */
import { type Instant, millisecondsOf } from "./instant.ts"

const twoDigits = (value: number) => String(value).padStart(2, "0")

/**
 * What is left until `end`, in its two largest units: "2d 4h", "3h 12m", "12m", "45s"; `null` once it has passed.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const timeLeft = (now: Instant, end: Instant): string | null => {
  const seconds = Math.floor((millisecondsOf(end) - millisecondsOf(now)) / 1000)
  if (!(seconds > 0)) return null

  const days = Math.floor(seconds / 86_400)
  const hours = Math.floor(seconds % 86_400 / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`
  if (hours > 0) return `${hours}h ${minutes}m`

  return minutes > 0 ? `${minutes}m` : `${seconds}s`
}

/**
 * How long someone has waited for an answer, as a badge says it: "Waiting" for a moment, then "Waiting 12m",
 * "Waiting 5h" within a day, then whole days ("Waiting 2d").
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const waitingWords = (since: Instant, now: Instant): string => {
  const seconds = Math.floor((millisecondsOf(now) - millisecondsOf(since)) / 1000)
  if (seconds >= 86_400) return `Waiting ${Math.floor(seconds / 86_400)}d`
  if (seconds >= 3600) return `Waiting ${Math.floor(seconds / 3600)}h`
  if (seconds >= 60) return `Waiting ${Math.floor(seconds / 60)}m`

  return seconds >= 5 ? `Waiting ${seconds}s` : "Waiting"
}

/**
 * A media time as a player shows it: "0:05", "12:40", "1:02:03".
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const mediaTime = (totalSeconds: number): string => {
  const whole = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor(whole % 3600 / 60)
  const seconds = twoDigits(whole % 60)

  return hours > 0 ? `${hours}:${twoDigits(minutes)}:${seconds}` : `${minutes}:${seconds}`
}
