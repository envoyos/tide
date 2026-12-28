import { useCallback, useState } from "react"

import { Calendar } from "@envoyos/tide-ui/calendar"
import { CalendarDaysIcon } from "@envoyos/tide-ui/icons"
import { TextMorph } from "torph/react"

const WEEKENDS = { weekday: [0, 6] } as const
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" })

// ISO dates are calendar days; reading them at local midnight keeps the weekday right in every time zone.
const dateOf = (iso: string) => new Date(`${iso}T00:00:00`)

export default function Limits() {
  const [day, setDay] = useState<string | null>(null)
  const change = useCallback(
    (next: string | Array<string> | null) => setDay(typeof next === "string" ? next : null),
    []
  )
  return (
    <div className="flex flex-col items-center gap-4">
      <Calendar value={day} onValueChange={change} min="2026-12-07" unavailable={WEEKENDS} weekStartsOn={1} />
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <CalendarDaysIcon aria-hidden="true" className="size-4 text-icon" />
        <TextMorph className="tabular-nums">
          {day === null ? "Weekdays from December 7" : `Call booked for ${DAY.format(dateOf(day))}`}
        </TextMorph>
      </p>
    </div>
  )
}
