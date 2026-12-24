/**
 * The React binding of `@envoyos/tide-ui/format`: the app root provides its settings once, and every component reads
 * the same `Format` through `useFormat`.
 * @stability unstable
 * @since 0.1.0
 */
import { createContext, type ReactNode, use, useMemo } from "react"

import { defaultFormatSettings, type Format, type FormatSettings, makeFormat } from "./format.ts"

const FormatContext = createContext<Format>(makeFormat(defaultFormatSettings))

/**
 * Gives every `useFormat` below it one `Format` for `settings`. It rebuilds the format only when the locale, zone or
 * clock changes, so a new settings object with the same values keeps every cached `Intl` object.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export function FormatProvider(props: { readonly settings: FormatSettings; readonly children: ReactNode }): ReactNode {
  const { locale, timeZone, hourCycle } = props.settings
  const format = useMemo(() => makeFormat({ locale, timeZone, hourCycle }), [locale, timeZone, hourCycle])

  return <FormatContext value={format}>{props.children}</FormatContext>
}

/**
 * The nearest provider's `Format`. Without one it uses `defaultFormatSettings`: the browser locale, the device zone
 * and a 24-hour clock.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export function useFormat(): Format {
  return use(FormatContext)
}
