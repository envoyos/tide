import { Field, FieldLabel } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"

import { teamMember } from "../../docs/samples/team.ts"

const EMIL = teamMember("elias_brandt")
const GABRIEL = teamMember("gabe_stone")

export default function States() {
  return (
    <div className="grid w-full max-w-[560px] grid-cols-1 gap-5 sm:grid-cols-2">
      <Field>
        <FieldLabel>Filled</FieldLabel>
        <Input defaultValue={EMIL.username} />
      </Field>
      <Field disabled>
        <FieldLabel>Disabled</FieldLabel>
        <Input defaultValue="admin" />
      </Field>
      <Field>
        <FieldLabel>Read-only</FieldLabel>
        <Input readOnly defaultValue={GABRIEL.email} />
      </Field>
      <Field invalid>
        <FieldLabel>Invalid</FieldLabel>
        <Input defaultValue={EMIL.name.toLowerCase()} />
      </Field>
      <Field>
        <FieldLabel>Empty</FieldLabel>
        <Input placeholder="Placeholder text" />
      </Field>
      <Field>
        <FieldLabel>Long value</FieldLabel>
        <Input defaultValue="a-very-long-project-name-that-is-far-too-wide-for-this-field-to-show" />
      </Field>
    </div>
  )
}
