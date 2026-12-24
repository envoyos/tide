/**
 * One formatter for every displayed time, date and number. Dates follow the browser locale and the owner's time zone;
 * times of day follow the owner's clock, 24-hour unless they chose 12-hour, through the same `clockText` Telegram and
 * Ask use. It imports neither React nor Effect's runtime, so model code can call it; `format-provider.tsx` binds it to
 * React.
 * @stability unstable
 * @since 0.1.0
 */
import { type Clock, clockText, DEFAULT_CLOCK } from "@envoyos/tide-domain/time/Clock"

/**
 * The clock for displayed times: `"h23"` reads "21:30", `"h12"` reads "9:30 PM".
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export type HourCycle = Clock

/**
 * Locale, zone and clock for every displayed value. `undefined` means the browser's own locale or the device's zone.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export interface FormatSettings {
  readonly locale?: string | undefined
  readonly timeZone?: string | undefined
  readonly hourCycle: HourCycle
}

/**
 * The browser locale, the device zone and a 24-hour clock.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const defaultFormatSettings: FormatSettings = { hourCycle: DEFAULT_CLOCK }

/**
 * A point in time, as Unix milliseconds or a `Date`.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export type Instant = number | Date

/**
 * How a number is written: at most `fractionDigits` decimals (the kind's default otherwise), at least
 * `minimumFractionDigits`, and with `signed` a "+" before a gain.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export interface NumberOptions {
  readonly fractionDigits?: number
  readonly minimumFractionDigits?: number
  readonly signed?: boolean
}

/**
 * Display functions for one settings value. Every function returns "—" for a non-finite number or an invalid date.
 * Calendar days and wall-clock fields are read in the settings' zone, not the device's.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export interface Format {
  readonly settings: FormatSettings
  /** "21:30", "9:30 PM". */
  readonly time: (at: Instant) => string
  /** Minutes after midnight on the owner's clock: 570 is "09:30" or "9:30 AM". With `hourOnly`, "09:00" or "9 AM". */
  readonly clock: (minutes: number, options?: { readonly hourOnly?: boolean }) => string
  /**
   * "Dec 19", "Fri, Dec 19", "Dec 19, 2025" in en-US. The year shows when it is not the current one, or with
   * `year: "always"`. `width: "long"` spells out the month and weekday: "Friday, December 19".
   */
  readonly date: (
    at: Instant,
    options?: {
      readonly weekday?: boolean
      readonly year?: "auto" | "always"
      readonly width?: "short" | "long"
    }
  ) => string
  /** "Dec 19, 21:30", or "Fri, Dec 19, 21:30" with `weekday`; the year follows the same rule as `date`. */
  readonly dateTime: (
    at: Instant,
    options?: { readonly weekday?: boolean; readonly year?: "auto" | "always" }
  ) => string
  /** "Dec 4 – 10" or "Nov 28 – Dec 4, 2025": the days from `start` to `end`, through `formatRange`. */
  readonly days: (start: Instant, end: Instant) => string
  /** "3 minutes ago", "in 2 hours", "now", through `Intl.RelativeTimeFormat`. */
  readonly ago: (at: Instant, now: Instant) => string
  /** A post's age the way X's byline writes it: "now", "42s", "5m", "3h", then its date as `date` writes it. */
  readonly age: (at: Instant, now: Instant) => string
  /** "1,234.5"; up to 3 fraction digits unless `fractionDigits` says otherwise. */
  readonly number: (value: number, options?: NumberOptions) => string
  /** A ratio: 0.423 is "42.3%"; up to 1 fraction digit unless `fractionDigits` says otherwise. */
  readonly percent: (ratio: number, options?: NumberOptions) => string
  /** "1.2K", as X writes counts. */
  readonly compact: (value: number, options?: NumberOptions) => string
  /** "512 B", "1.5 KB", "8 GB": multiples of 1,024. */
  readonly bytes: (bytes: number) => string
  /** The weekday alone: "F", "Fri" (the default) or "Friday". */
  readonly weekday: (at: Instant, width?: "narrow" | "short" | "long") => string
  /** The month alone, "December", or "December 2026" with `year`; `width: "short"` gives "Dec". */
  readonly month: (at: Instant, options?: { readonly width?: "short" | "long"; readonly year?: boolean }) => string
  /** The day of the month alone, in the locale's digits: "19". */
  readonly day: (at: Instant) => string
  /** The calendar day as "2026-12-19", for keys and comparisons. Not localized. */
  readonly dayKey: (at: Instant) => string
  /** Minutes after midnight on the wall clock, for comparing with `clock` values. `NaN` for an invalid instant. */
  readonly minuteOfDay: (at: Instant) => number
}

const placeholder = "—"
const dayMilliseconds = 86_400_000
const byteUnits = ["B", "KB", "MB", "GB", "TB"] as const

// Relative-time steps: the unit applies while the rounded count stays below the limit.
const relativeUnits = [
  ["minute", 60_000, 60],
  ["hour", 3_600_000, 24],
  ["day", dayMilliseconds, 7],
  ["week", 7 * dayMilliseconds, 5],
  ["month", 30.4375 * dayMilliseconds, 12],
  ["year", 365.25 * dayMilliseconds, Infinity]
] as const

// The Date range is ±8.64e15 ms. A finite instant outside it would make Intl throw, so it counts as invalid.
const millisecondsOf = (at: Instant) => {
  const milliseconds = typeof at === "number" ? at : at.getTime()

  return Math.abs(milliseconds) > 8.64e15 ? Number.NaN : milliseconds
}

// A malformed locale or an unknown zone from a setting would throw on the first format, inside render, so it falls
// back to the device's own.
const accepted = (make: () => unknown): boolean => {
  try {
    make()
    return true
  } catch {
    return false
  }
}

const twoDigits = (value: number) => String(value).padStart(2, "0")

const wrapMinutes = (minutes: number) => (Math.floor(minutes) % 1440 + 1440) % 1440

/**
 * Builds the display functions for `settings`. Each `Intl` object is created on first use and reused, so callers
 * hold one `Format` per settings value instead of creating one per call.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export function makeFormat(settings: FormatSettings): Format {
  const { hourCycle } = settings
  const locale = settings.locale !== undefined && accepted(() => new Intl.DateTimeFormat(settings.locale)) ?
    settings.locale :
    undefined
  const timeZone = settings.timeZone !== undefined &&
      accepted(() => new Intl.DateTimeFormat("en-US", { timeZone: settings.timeZone })) ?
    settings.timeZone :
    undefined
  const built = new Map<string, unknown>()
  const once = <A>(key: string, make: () => A): A => {
    if (!built.has(key)) built.set(key, make())

    return built.get(key) as A
  }

  const dates = (key: string, options: Intl.DateTimeFormatOptions) =>
    once("date:" + key, () => new Intl.DateTimeFormat(locale, { timeZone, ...options }))
  const numbers = (key: string, options: Intl.NumberFormatOptions, extra: NumberOptions | undefined) => {
    const { fractionDigits, minimumFractionDigits, signed } = extra ?? {}
    const full: Intl.NumberFormatOptions = {
      ...options,
      ...(fractionDigits === undefined ? {} : { maximumFractionDigits: fractionDigits }),
      ...(minimumFractionDigits === undefined ? {} : { minimumFractionDigits }),
      ...(signed === true ? { signDisplay: "exceptZero" } : {})
    }

    return once(
      "number:" + key + ":" + fractionDigits + ":" + minimumFractionDigits + ":" + signed,
      () => new Intl.NumberFormat(locale, full)
    )
  }
  const relative = (numeric: "always" | "auto") =>
    once("relative:" + numeric, () => new Intl.RelativeTimeFormat(locale, { numeric }))

  // Wall-clock fields in the format's zone. en-US on the Gregorian calendar with Western digits parses as numbers.
  const fields = (milliseconds: number) => {
    const parts = once("fields", () =>
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        calendar: "gregory",
        numberingSystem: "latn",
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric"
      }))
    const values = Object.fromEntries(
      parts.formatToParts(milliseconds).map((part) => [part.type, Number(part.value)])
    )

    return {
      year: values.year!,
      month: values.month!,
      day: values.day!,
      minuteOfDay: values.hour! * 60 + values.minute!
    }
  }
  const showYear = (milliseconds: number, year: "auto" | "always" | undefined, now: number) =>
    year === "always" || fields(milliseconds).year !== fields(now).year

  const dateText = (milliseconds: number, options: Parameters<Format["date"]>[1], now: number) => {
    const long = options?.width === "long"
    const weekday = options?.weekday === true
    const year = showYear(milliseconds, options?.year, now)

    return dates("day:" + long + weekday + year, {
      day: "numeric",
      month: long ? "long" : "short",
      ...(weekday ? { weekday: long ? "long" : "short" } : {}),
      ...(year ? { year: "numeric" } : {})
    }).format(milliseconds)
  }

  const time: Format["time"] = (at) => {
    const milliseconds = millisecondsOf(at)

    return Number.isFinite(milliseconds) ? clockText(fields(milliseconds).minuteOfDay, hourCycle) : placeholder
  }

  const date: Format["date"] = (at, options) => {
    const milliseconds = millisecondsOf(at)

    return Number.isFinite(milliseconds) ? dateText(milliseconds, options, Date.now()) : placeholder
  }

  return {
    settings,
    time,
    clock: (minutes, options) => Number.isFinite(minutes) ? clockText(minutes, hourCycle, options) : placeholder,
    date,
    dateTime: (at, options) => {
      const milliseconds = millisecondsOf(at)
      if (!Number.isFinite(milliseconds)) return placeholder

      return dateText(milliseconds, options, Date.now()) + ", " + time(milliseconds)
    },
    days: (start, end) => {
      const from = millisecondsOf(start)
      const to = millisecondsOf(end)
      if (!Number.isFinite(from) || !Number.isFinite(to)) return placeholder

      const now = Date.now()
      const year = showYear(from, undefined, now) || showYear(to, undefined, now)

      return dates("days:" + year, { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) })
        .formatRange(Math.min(from, to), Math.max(from, to))
    },
    ago: (at, now) => {
      const difference = millisecondsOf(at) - millisecondsOf(now)
      if (!Number.isFinite(difference)) return placeholder
      if (Math.abs(difference) < 60_000) return relative("auto").format(0, "second")

      for (const [unit, size, limit] of relativeUnits) {
        const count = Math.round(Math.abs(difference) / size)
        if (count < limit) return relative("always").format(Math.sign(difference) * count, unit)
      }

      return placeholder
    },
    age: (at, now) => {
      const milliseconds = millisecondsOf(at)
      const seconds = Math.floor((millisecondsOf(now) - milliseconds) / 1000)
      if (!Number.isFinite(seconds)) return placeholder
      if (seconds < 5) return "now"
      if (seconds < 60) return `${seconds}s`
      if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
      if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`

      return dateText(milliseconds, undefined, millisecondsOf(now))
    },
    number: (value, options) => Number.isFinite(value) ? numbers("plain", {}, options).format(value) : placeholder,
    percent: (ratio, options) =>
      Number.isFinite(ratio)
        ? numbers("percent", { style: "percent", maximumFractionDigits: 1 }, options).format(ratio)
        : placeholder,
    compact: (value, options) =>
      Number.isFinite(value)
        ? numbers("compact", { notation: "compact", maximumFractionDigits: 1 }, options).format(value)
        : placeholder,
    bytes: (value) => {
      if (!Number.isFinite(value)) return placeholder

      let scale = 0
      while (scale < byteUnits.length - 1 && Math.abs(value) >= 1024 ** (scale + 1)) scale++
      // 1,023.96 KB rounds to "1,024 KB"; show it as the next unit instead.
      if (scale < byteUnits.length - 1 && Math.round(Math.abs(value) / 1024 ** scale * 10) / 10 >= 1024) scale++

      return numbers("bytes", {}, { fractionDigits: scale === 0 ? 0 : 1 }).format(value / 1024 ** scale) + " " +
        byteUnits[scale]
    },
    weekday: (at, width = "short") => {
      const milliseconds = millisecondsOf(at)

      return Number.isFinite(milliseconds)
        ? dates("weekday:" + width, { weekday: width }).format(milliseconds)
        : placeholder
    },
    month: (at, options) => {
      const milliseconds = millisecondsOf(at)
      if (!Number.isFinite(milliseconds)) return placeholder

      const width = options?.width ?? "long"
      const year = options?.year === true

      return dates("month:" + width + year, { month: width, ...(year ? { year: "numeric" } : {}) }).format(milliseconds)
    },
    day: (at) => {
      const milliseconds = millisecondsOf(at)

      return Number.isFinite(milliseconds) ? dates("dayOfMonth", { day: "numeric" }).format(milliseconds) : placeholder
    },
    dayKey: (at) => {
      const milliseconds = millisecondsOf(at)
      if (!Number.isFinite(milliseconds)) return placeholder

      const { year, month, day } = fields(milliseconds)

      return year + "-" + twoDigits(month) + "-" + twoDigits(day)
    },
    minuteOfDay: (at) => {
      const milliseconds = millisecondsOf(at)

      return Number.isFinite(milliseconds) ? fields(milliseconds).minuteOfDay : Number.NaN
    }
  }
}

/**
 * The number functions, which read no zone or clock: for model code with no `Format` at hand.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const numbers: Pick<Format, "number" | "percent" | "compact" | "bytes"> = makeFormat(defaultFormatSettings)

// Browsers list some zones by their old names (`Asia/Calcutta`); people search for the city as it is called now.
const renamedCities: Readonly<Record<string, string>> = {
  Calcutta: "Kolkata",
  Kiev: "Kyiv",
  Saigon: "Ho Chi Minh",
  Rangoon: "Yangon",
  Katmandu: "Kathmandu",
  Godthab: "Nuuk"
}

/**
 * A time zone as people read it, its city as it is called now: "Asia/Calcutta" is "Kolkata, Asia",
 * "America/Argentina/Buenos_Aires" is "Buenos Aires, America, Argentina".
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const zoneName = (zone: string): string => {
  const parts = zone.split("/").map((part) => renamedCities[part] ?? part.replaceAll("_", " "))
  const city = parts.at(-1) ?? zone

  return parts.length === 1 ? city : `${city}, ${parts.slice(0, -1).join(", ")}`
}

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

/**
 * Minutes after midnight as "HH:mm", for `<input type="time">` values and stored slots. Not localized: 570 is "09:30"
 * and 1440 wraps to "00:00". A non-finite value gives "", an empty input.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const clockValue = (minutes: number): string => {
  if (!Number.isFinite(minutes)) return ""

  const wrapped = wrapMinutes(minutes)

  return twoDigits(Math.floor(wrapped / 60)) + ":" + twoDigits(wrapped % 60)
}

/**
 * Reads an "HH:mm" or "HH:mm:ss" value as minutes after midnight. Seconds are dropped. Anything else is `undefined`.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const parseClockValue = (value: string): number | undefined => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(value)

  return match === null ? undefined : Number(match[1]) * 60 + Number(match[2])
}
