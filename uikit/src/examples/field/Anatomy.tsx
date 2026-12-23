import { Field, FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"

export default function Anatomy() {
  return (
    <Field className="max-w-96">
      <FieldLabel>Project name</FieldLabel>
      <Input placeholder="Marketing site" />
      <FieldDescription>Shown in the sidebar and in invitations.</FieldDescription>
    </Field>
  )
}
