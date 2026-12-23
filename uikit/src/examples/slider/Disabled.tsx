import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Slider } from "@envoyos/tide-ui/slider"

export default function Disabled() {
  return (
    <Field className="max-w-80" disabled>
      <FieldLabel>
        Video quality
        <span className="text-fg tabular-nums">40%</span>
      </FieldLabel>
      <Slider disabled defaultValue={40} />
      <FieldDescription>Set by your workspace admin.</FieldDescription>
    </Field>
  )
}
