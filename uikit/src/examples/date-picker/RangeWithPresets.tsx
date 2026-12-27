import { useCallback, useState } from "react"

import {
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerPreset,
  DatePickerSeparator,
  DatePickerTrigger
} from "@envoyos/tide-ui/date-picker"
import { CalendarDaysIcon } from "@envoyos/tide-ui/icons"
import { TextMorph } from "torph/react"

// Built from local parts: toISOString would give tomorrow's date to evenings west of UTC.
function isoIn(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

const TODAY = isoIn(0)
const WEEK: [string, string] = [TODAY, isoIn(7)]
const MONTH: [string, string] = [TODAY, isoIn(30)]
const QUARTER: [string, string] = [TODAY, isoIn(90)]
const MS_PER_DAY = 86_400_000

const PRESETS = (
  <>
    <DatePickerPreset value={WEEK}>Next 7 days</DatePickerPreset>
    <DatePickerPreset value={MONTH}>Next 30 days</DatePickerPreset>
    <DatePickerPreset value={QUARTER}>Next 90 days</DatePickerPreset>
  </>
)

// ISO dates are calendar days; reading them at local midnight keeps the weekday right in every time zone.
const dateOf = (iso: string) => new Date(`${iso}T00:00:00`)

export default function RangeWithPresets() {
  const [range, setRange] = useState<[string, string] | null>(null)
  const change = useCallback(
    (next: string | [string, string] | null) => setRange(Array.isArray(next) ? next : null),
    []
  )
  const days = range === null
    ? 0
    : Math.round((dateOf(range[1]).getTime() - dateOf(range[0]).getTime()) / MS_PER_DAY) + 1
  return (
    <div className="flex w-full max-w-96 flex-col gap-3">
      <DatePicker mode="range" value={range} onValueChange={change} min={TODAY}>
        <DatePickerInput aria-label="Sprint starts" placeholder="Starts" />
        <DatePickerSeparator />
        <DatePickerInput end aria-label="Sprint ends" placeholder="Ends" />
        <DatePickerTrigger />
        <DatePickerContent presets={PRESETS} />
      </DatePicker>
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <CalendarDaysIcon aria-hidden="true" className="size-4 text-icon" />
        <TextMorph className="tabular-nums">
          {range === null ? "Pick a range or a preset" : `A ${days} day sprint`}
        </TextMorph>
      </p>
    </div>
  )
}
