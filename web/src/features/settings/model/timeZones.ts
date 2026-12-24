/**
 * The IANA time zones a person can pick, named as they'd search for them.
 * @stability unstable
 * @since 0.0.1
 */
import { zoneName } from "@envoyos/tide-ui/format"

/**
 * A time zone as the picker lists it: its IANA name, a label to search by and its offset.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ZoneOption {
  readonly value: string
  /** "Kolkata, Asia": the city first, then where it is. */
  readonly label: string
  /** "GMT+5:30", as of `at`. */
  readonly offset: string
}

/**
 * A zone's offset from GMT at `at`: "GMT+5:30", "GMT" (some engines write "GMT+0").
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const zoneOffset = (zone: string, at: Date): string => {
  const offset = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value

  return offset === undefined || offset === "GMT+0" ? "GMT" : offset
}

/**
 * The zone this browser is on.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const browserZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone

/**
 * Every zone the browser knows, with UTC, sorted by name; offsets as of `at` (now by default).
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const zoneOptions = (at: Date = new Date()): ReadonlyArray<ZoneOption> => {
  const zones = new Set(["UTC", ...Intl.supportedValuesOf("timeZone")])

  return [...zones].map((value) => ({ value, label: zoneName(value), offset: zoneOffset(value, at) }))
    .sort((a, b) => a.label.localeCompare(b.label))
}
