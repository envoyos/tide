import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Slider } from "@envoyos/tide-ui/slider"

const formatPercent = (value: number) => `${String(value)}%`

export default function Disabled() {
  return (
    <Field className="max-w-80" disabled>
      <FieldLabel>
        Video quality
        <span aria-hidden="true" className="text-fg tabular-nums">
          40%
        </span>
      </FieldLabel>
      <Slider disabled defaultValue={40} format={formatPercent} formatValue={formatPercent} />
      <FieldDescription>Set by your workspace admin.</FieldDescription>
    </Field>
  )
}
