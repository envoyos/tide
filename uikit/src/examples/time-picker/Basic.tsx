import { useCallback, useState } from "react"

import { TimePicker, twentyFourHour } from "@envoyos/tide-ui/time-picker"
import { ClockIcon } from "lucide-react"

export default function Basic() {
  const [time, setTime] = useState<number | null>(21 * 60 + 30)
  const change = useCallback((minutes: number) => setTime(minutes), [])
  return (
    <div className="flex w-56 flex-col items-center gap-4">
      <TimePicker value={time} onValueChange={change} aria-label="Reminder time" className="w-full" />
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <ClockIcon aria-hidden="true" className="size-4 text-icon" />
        <span className="tabular-nums">{time === null ? "No time yet" : `Reminder at ${twentyFourHour(time)}`}</span>
      </p>
    </div>
  )
}
