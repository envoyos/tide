import { Field, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { NumberInput } from "@envoyos/tide-ui/number-input"

export default function States() {
  return (
    <div className="grid w-full max-w-[560px] grid-cols-1 gap-5 sm:grid-cols-2">
      <Field>
        <FieldLabel>At the minimum</FieldLabel>
        <NumberInput defaultValue={1} min={1} max={10} aria-label="At the minimum" />
      </Field>
      <Field>
        <FieldLabel>Empty</FieldLabel>
        <NumberInput defaultValue={null} placeholder="0" aria-label="Empty count" />
      </Field>
      <Field invalid>
        <FieldLabel>Invalid</FieldLabel>
        <NumberInput defaultValue={40} aria-label="Invalid count" />
        <FieldError>Pick 30 or fewer</FieldError>
      </Field>
      <Field disabled>
        <FieldLabel>Disabled</FieldLabel>
        <NumberInput disabled defaultValue={0} aria-label="Disabled count" />
      </Field>
      <Field>
        <FieldLabel>Huge number</FieldLabel>
        <NumberInput defaultValue={1284903117} unit="USD" aria-label="Huge number" />
      </Field>
    </div>
  )
}
