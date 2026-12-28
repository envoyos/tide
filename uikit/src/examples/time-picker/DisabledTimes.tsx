import { useCallback, useState } from "react"

import { useFormat } from "@envoyos/tide-ui/format-provider"
import { ClockIcon } from "@envoyos/tide-ui/icons"
import { TimePicker } from "@envoyos/tide-ui/time-picker"

// Office hours, as an example of times that can't be chosen: before 09:00 and from 18:00.
const outsideHours = (minutes: number) => minutes < 9 * 60 || minutes >= 18 * 60

export default function DisabledTimes() {
  const [time, setTime] = useState<number | null>(null)
  const format = useFormat()
  const change = useCallback((minutes: number) => setTime(minutes), [])
  return (
    <div className="flex w-56 flex-col items-center gap-4">
      <TimePicker
        value={time}
        onValueChange={change}
        isDisabled={outsideHours}
        placeholder="Pick a time"
        aria-label="Call time"
        className="w-full"
      />
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <ClockIcon aria-hidden="true" className="size-4 text-icon" />
        <span className="tabular-nums">{time === null ? "09:00 to 18:00" : `Call at ${format.clock(time)}`}</span>
      </p>
    </div>
  )
}
