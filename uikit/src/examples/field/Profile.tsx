import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"
import { Switch } from "@envoyos/tide-ui/switch"

import { teamMember } from "../../docs/samples/team.ts"

const ME = teamMember("emilkowalski")

export default function Profile() {
  return (
    <FieldSet className="w-full max-w-96">
      <FieldLegend>Profile</FieldLegend>
      <FieldGroup>
        <Field>
          <FieldLabel>Username</FieldLabel>
          <Input defaultValue={ME.username} />
        </Field>
        <Field>
          <FieldLabel>Display name</FieldLabel>
          <Input defaultValue={ME.name} />
        </Field>
        <Field>
          <FieldLabel>
            Weekly summary
            <Switch defaultChecked aria-label="Weekly summary" />
          </FieldLabel>
          <FieldDescription>A Monday email with activity across your projects.</FieldDescription>
        </Field>
      </FieldGroup>
    </FieldSet>
  )
}
