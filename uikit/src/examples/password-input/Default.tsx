import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { PasswordInput } from "@envoyos/tide-ui/password-input"

export default function Default() {
  return (
    <Field className="max-w-96">
      <FieldLabel>Secret API key</FieldLabel>
      <PasswordInput
        placeholder="sk_live_…"
        autoComplete="off"
        defaultValue="sk_live_8f2c41d09a"
      />
      <FieldDescription>Press the eye to check it before you copy it.</FieldDescription>
    </Field>
  )
}
