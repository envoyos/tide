import { useCallback, useMemo } from "react"

import {
  DatePicker,
  DatePickerClear,
  DatePickerContent,
  DatePickerInput,
  type DatePickerProps,
  DatePickerTrigger
} from "./date-picker.tsx"
import { clockValue, parseClockValue } from "./format.ts"
import { cn } from "./lib/cn.ts"
import { TimePicker } from "./time-picker.tsx"

export interface DateFieldProps {
  /** The day as "2026-12-31"; empty when none is chosen. */
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly "aria-label": string
  readonly placeholder?: string
  /** The first day that can be chosen, as "2026-12-31". */
  readonly min?: string
  readonly size?: DatePickerProps["size"]
  readonly disabled?: boolean
  readonly className?: string
}

/** One day, typed or picked from a calendar. A button takes it away again. */
export function DateField({
  value,
  onValueChange,
  "aria-label": label,
  placeholder = "Pick a date",
  min,
  size,
  disabled,
  className
}: DateFieldProps) {
  const change = useCallback<NonNullable<DatePickerProps["onValueChange"]>>(
    (next) => onValueChange(typeof next === "string" ? next : ""),
    [onValueChange]
  )
  return (
    <DatePicker
      value={value === "" ? null : value}
      onValueChange={change}
      {...(min === undefined ? {} : { min })}
      {...(size === undefined ? {} : { size })}
      {...(disabled === undefined ? {} : { disabled })}
      {...(className === undefined ? {} : { className })}
    >
      <DatePickerInput aria-label={label} placeholder={placeholder} />
      <DatePickerClear />
      <DatePickerTrigger />
      <DatePickerContent />
    </DatePicker>
  )
}

const MORNING = 9 * 60

/** A day and a time on it as "2026-12-31T21:30"; empty when no day is chosen. A day alone starts at 9 in the morning. */
export function DateTimeField(
  { value, onValueChange, "aria-label": label, size, disabled, className }: DateFieldProps
) {
  const [day = "", clock = ""] = value.split("T")
  const minutes = useMemo(() => parseClockValue(clock) ?? null, [clock])

  const changeDay = useCallback(
    (next: string) => onValueChange(next === "" ? "" : `${next}T${clockValue(minutes ?? MORNING)}`),
    [minutes, onValueChange]
  )
  const changeTime = useCallback((next: number) => onValueChange(`${day}T${clockValue(next)}`), [day, onValueChange])

  return (
    <div role="group" aria-label={label} className={cn("flex min-w-0 gap-2", className)}>
      <DateField
        value={day}
        onValueChange={changeDay}
        aria-label={`${label}, date`}
        {...(size === undefined ? {} : { size })}
        {...(disabled === undefined ? {} : { disabled })}
      />
      <TimePicker
        value={minutes}
        onValueChange={changeTime}
        aria-label={`${label}, time`}
        disabled={disabled === true || day === ""}
        className="w-28 shrink-0"
        {...(size === undefined ? {} : { size })}
      />
    </div>
  )
}
