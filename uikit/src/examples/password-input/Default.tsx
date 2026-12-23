import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { PasswordInput } from "@envoyos/tide-ui/password-input"

export default function Default() {
  return (
    <Field className="max-w-96">
      <FieldLabel>Current password</FieldLabel>
      <PasswordInput autoComplete="current-password" defaultValue="Sunrise-harbor-42" />
      <FieldDescription>Press the eye to check what you typed.</FieldDescription>
    </Field>
  )
}
