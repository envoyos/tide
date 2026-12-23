import { Field, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { PasswordInput } from "@envoyos/tide-ui/password-input"

export default function States() {
  return (
    <div className="grid w-full max-w-[560px] grid-cols-1 gap-5 sm:grid-cols-2">
      <Field>
        <FieldLabel>Visible</FieldLabel>
        <PasswordInput defaultVisible defaultValue="correct horse battery" autoComplete="off" />
      </Field>
      <Field invalid>
        <FieldLabel>Invalid</FieldLabel>
        <PasswordInput defaultValue="hunter2" autoComplete="off" />
        <FieldError>Use at least 12 characters.</FieldError>
      </Field>
      <Field disabled>
        <FieldLabel>Disabled</FieldLabel>
        <PasswordInput disabled defaultValue="locked" />
      </Field>
      <Field>
        <FieldLabel>Empty</FieldLabel>
        <PasswordInput placeholder="Passphrase" autoComplete="off" />
      </Field>
    </div>
  )
}
