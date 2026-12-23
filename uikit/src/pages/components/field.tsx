import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { Input } from "@envoyos/tide-ui/input"

import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import anatomy from "../../examples/field/Anatomy.tsx?example"
import profile from "../../examples/field/Profile.tsx?example"
import validation from "../../examples/field/Validation.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Field",
  group: "Forms",
  order: 4,
  lead: "Label, control, help and error in one column.",
  uses: ["@ui-sdk/react/field", "motion", "web-haptics"]
}

const PROPS = [
  {
    name: "invalid",
    type: "boolean",
    description: "Marks the field as having an error."
  },
  {
    name: "disabled",
    type: "boolean",
    default: "false",
    description: "Disables the control and dims every part."
  },
  {
    name: "name",
    type: "string",
    description: "The name the control submits under when it has none."
  },
  {
    name: "FieldError match",
    type: "boolean | ValidityKey",
    description: "When to show the error."
  }
] as const

export default function FieldPage() {
  return (
    <>
      <Section title="Anatomy">
        <Preview example={anatomy} />
      </Section>

      <Section title="Validation">
        <Preview height="lg" example={validation} />
      </Section>

      <Section title="States">
        <Preview>
          <div className="grid w-full max-w-[560px] grid-cols-1 gap-5 sm:grid-cols-2">
            <Field disabled>
              <FieldLabel>Workspace address</FieldLabel>
              <Input defaultValue="northwind" />
              <FieldDescription>The address is locked while a custom domain is connected.</FieldDescription>
            </Field>
            <Field invalid>
              <FieldLabel>Workspace address</FieldLabel>
              <Input defaultValue="north wind" />
              <FieldError>
                Addresses use lowercase letters, numbers and hyphens only, so replace the space between the words
              </FieldError>
            </Field>
          </div>
        </Preview>
      </Section>

      <Section title="Field set">
        <Preview height="lg" example={profile} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
