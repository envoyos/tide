import { useCallback, useState } from "react"

import { Calendar } from "@envoyos/tide-ui/calendar"
import { CalendarDaysIcon } from "@envoyos/tide-ui/icons"
import { TextMorph } from "torph/react"

const SPRINT: [string, string] = ["2026-12-08", "2026-12-14"]
const SHORT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const MS_PER_DAY = 86_400_000

// ISO dates are calendar days; reading them at local midnight keeps the weekday right in every time zone.
const dateOf = (iso: string) => new Date(`${iso}T00:00:00`)

export default function Range() {
  const [range, setRange] = useState<[string, string] | null>(SPRINT)
  const change = useCallback((next: string | Array<string> | null) => {
    setRange(Array.isArray(next) && next.length === 2 ? [next[0] ?? "", next[1] ?? ""] : null)
  }, [])
  const days = range === null
    ? 0
    : Math.round((dateOf(range[1]).getTime() - dateOf(range[0]).getTime()) / MS_PER_DAY) + 1
  return (
    <div className="flex flex-col items-center gap-4">
      <Calendar mode="range" value={range} onValueChange={change} weekStartsOn={1} />
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <CalendarDaysIcon aria-hidden="true" className="size-4 text-icon" />
        <TextMorph className="tabular-nums">
          {range === null ?
            "Pick the first and last day" :
            `${SHORT.format(dateOf(range[0]))} to ${SHORT.format(dateOf(range[1]))}, ${days} days`}
        </TextMorph>
      </p>
    </div>
  )
}
