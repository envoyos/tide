import { useCallback, useState } from "react"

import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { NumberInput } from "@envoyos/tide-ui/number-input"
import { TextMorph } from "torph/react"

// The unit is part of the format, so it reads with the number ("2.50 hr") instead of beside the stepper.
const HOURS = {
  style: "unit",
  unit: "hour",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2
} as const
const HOURS_FORMAT = new Intl.NumberFormat(undefined, HOURS)

export default function DecimalSteps() {
  const [hours, setHours] = useState<number | null>(0.75)
  const change = useCallback((value: number | null) => setHours(value), [])
  const total = HOURS_FORMAT.format((hours ?? 0) * 7)
  return (
    <Field className="max-w-80">
      <FieldLabel>Focus time a day</FieldLabel>
      <NumberInput
        value={hours}
        onValueChange={change}
        min={0}
        max={4}
        step={0.25}
        largeStep={1}
        format={HOURS}
        aria-label="Focus time a day"
      />
      <FieldDescription>
        That's <TextMorph className="font-medium text-fg tabular-nums">{total}</TextMorph> of focused work a week
      </FieldDescription>
    </Field>
  )
}
