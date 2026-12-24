import { clockText } from "@envoyos/tide-domain/time/Clock"
import { useCallback, useMemo } from "react"

import { useFormat } from "./format-provider.tsx"
import { clockValue, type HourCycle, parseClockValue } from "./format.ts"
import { cn } from "./lib/cn.ts"

import { Select, SelectContent, SelectItem, SelectTrigger, type SelectTriggerProps } from "./select.tsx"

const DAY_MINUTES = 24 * 60

export interface TimePickerProps {
  /** The time chosen, in minutes after midnight; `null` before one is. */
  readonly value: number | null
  readonly onValueChange: (minutes: number) => void
  /** Positive whole minutes between the times offered. A missing or invalid step means 15. */
  readonly step?: number
  /** Times that can't be chosen (past, or too late), in minutes after midnight. They stay listed, dimmed. */
  readonly isDisabled?: (minutes: number) => boolean
  /** How good each time is, 0 to 1: a short bar beside each time, fuller for the better ones. */
  readonly shading?: (minutes: number) => number
  /** The clock the times are named on: "21:30" or "9:30 PM". The nearest `FormatProvider`'s by default. */
  readonly hourCycle?: HourCycle
  readonly placeholder?: string
  readonly size?: SelectTriggerProps["size"]
  readonly disabled?: boolean
  readonly "aria-label"?: string
  readonly className?: string
}

// A bar as long as `share` of its track: the same mark as the schedule dialog's best times.
function Shade({ share }: { readonly share: number }) {
  const fill = useMemo(() => ({ width: `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%` }), [share])
  return (
    <span aria-hidden="true" className="relative ms-auto h-1.5 w-8 shrink-0 overflow-hidden rounded-full bg-field-2">
      <span className={cn("absolute inset-y-0 start-0 rounded-full bg-accent", share <= 0 && "hidden")} style={fill} />
    </span>
  )
}

/**
 * A time of day from a list, on a 24-hour clock ("21:30") or a 12-hour one ("9:30 PM"), every `step` minutes (15 by
 * default). A value between steps is listed too, so it shows as chosen. Times `isDisabled` refuses stay in the list, dimmed, so the day's shape doesn't shift. A popover on desktop, a sheet on
 * small touch screens. With `shading`, each time has a short bar saying how good it is.
 */
export function TimePicker({
  value,
  onValueChange,
  step,
  isDisabled,
  shading,
  hourCycle,
  placeholder = "Time",
  size,
  disabled,
  "aria-label": label = "Time",
  className
}: TimePickerProps) {
  const interval = step !== undefined && Number.isSafeInteger(step) && step > 0 ? step : 15
  // Minutes past the end of the day wrap to the next one, so 1440 reads as midnight, not 24:00.
  const current = value === null ? null : (value % DAY_MINUTES + DAY_MINUTES) % DAY_MINUTES
  const times = useMemo(() => {
    const grid = Array.from({ length: Math.ceil(DAY_MINUTES / interval) }, (_, index) => index * interval)
    return current === null || current % interval === 0 ? grid : [...grid, current].toSorted((a, b) => a - b)
  }, [current, interval])
  const provided = useFormat().settings.hourCycle
  const cycle = hourCycle ?? provided
  const named = useCallback((minutes: number) => clockText(minutes, cycle), [cycle])
  const change = useCallback((key: string | null) => {
    const minutes = key === null ? undefined : parseClockValue(key)
    if (minutes !== undefined) onValueChange(minutes)
  }, [onValueChange])

  return (
    <Select<string>
      value={current === null ? null : clockValue(current)}
      onValueChange={change}
      presentation="auto"
      {...(disabled === undefined ? {} : { disabled })}
    >
      <SelectTrigger
        aria-label={label}
        placeholder={placeholder}
        {...(size === undefined ? {} : { size })}
        {...(className === undefined ? {} : { className })}
      />
      <SelectContent>
        {times.map((minutes) => (
          <SelectItem
            key={minutes}
            value={clockValue(minutes)}
            label={named(minutes)}
            disabled={isDisabled?.(minutes) ?? false}
            className="tabular"
          >
            {shading === undefined ? named(minutes) : (
              <span className="flex items-center gap-3">
                {named(minutes)}
                <Shade share={shading(minutes)} />
              </span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
