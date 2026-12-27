import { useCallback, useState } from "react"

import {
  DatePicker,
  DatePickerClear,
  DatePickerContent,
  DatePickerInput,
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
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })
const MS_PER_DAY = 86_400_000

// ISO dates are calendar days; reading them at local midnight keeps the weekday right in every time zone.
const dateOf = (iso: string) => new Date(`${iso}T00:00:00`)

export default function Single() {
  const [due, setDue] = useState<string | null>(null)
  const change = useCallback(
    (next: string | [string, string] | null) => setDue(typeof next === "string" ? next : null),
    []
  )
  const days = due === null ? 0 : Math.round((dateOf(due).getTime() - dateOf(TODAY).getTime()) / MS_PER_DAY)
  return (
    <div className="flex w-full max-w-80 flex-col gap-3">
      <DatePicker value={due} onValueChange={change} min={TODAY}>
        <DatePickerInput aria-label="Due on" placeholder="Due date" />
        <DatePickerClear />
        <DatePickerTrigger />
        <DatePickerContent />
      </DatePicker>
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <CalendarDaysIcon aria-hidden="true" className="size-4 text-icon" />
        <TextMorph className="tabular-nums">
          {due === null ?
            "No due date" :
            days === 0 ?
            "Due today" :
            `Due ${DAY.format(dateOf(due))}, in ${days === 1 ? "1 day" : `${days} days`}`}
        </TextMorph>
      </p>
    </div>
  )
}
