import { Field, FieldDescription, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { NativeSelect, NativeSelectGroup, NativeSelectOption } from "@envoyos/tide-ui/native-select"

import { Preview, PropsTable, Section, Specimen } from "../../docs/kit.tsx"
import inField from "../../examples/native-select/InField.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Native select",
  group: "Forms",
  order: 18,
  lead: "The browser's own select, styled like Input.",
  uses: ["@ui-sdk/react/field", "torph"]
}

const SIZES = ["sm", "md", "lg"] as const

function Plans() {
  return (
    <>
      <NativeSelectOption value="">Choose a plan</NativeSelectOption>
      <NativeSelectOption value="free">Free</NativeSelectOption>
      <NativeSelectOption value="pro">Pro</NativeSelectOption>
      <NativeSelectOption value="team">Team, billed per seat with annual invoicing</NativeSelectOption>
    </>
  )
}

const PROPS = [
  { name: "size", type: "\"sm\" | \"md\" | \"lg\"", default: "\"md\"", description: "36, 48 or 56px, like Input." },
  {
    name: "aria-invalid",
    type: "boolean",
    description: "Tints it red."
  },
  { name: "disabled", type: "boolean", description: "Or from the surrounding Field." },
  {
    name: "…select props",
    type: "ComponentProps<\"select\">",
    description: "Any native select prop."
  }
] as const

export default function NativeSelectPage() {
  return (
    <>
      <Section title="In a field">
        <Preview example={inField} />
      </Section>

      <Section title="Sizes">
        <Preview>
          {SIZES.map((size) => (
            <Specimen key={size} label={size} className="w-full max-w-[220px]">
              <NativeSelect size={size} defaultValue="pro" aria-label="Plan">
                <Plans />
              </NativeSelect>
            </Specimen>
          ))}
        </Preview>
      </Section>

      <Section title="States">
        <Preview>
          <div className="grid w-full max-w-[640px] grid-cols-1 gap-5 sm:grid-cols-2">
            <Field invalid>
              <FieldLabel>Plan</FieldLabel>
              <NativeSelect defaultValue="">
                <Plans />
              </NativeSelect>
              <FieldError>Choose a plan to continue.</FieldError>
            </Field>
            <Field disabled>
              <FieldLabel>Workspace</FieldLabel>
              <NativeSelect defaultValue="acme">
                <NativeSelectOption value="acme">Acme Inc.</NativeSelectOption>
              </NativeSelect>
              <FieldDescription>Managed by your administrator.</FieldDescription>
            </Field>
            <Field className="max-w-[200px]">
              <FieldLabel>Narrow</FieldLabel>
              <NativeSelect defaultValue="team">
                <Plans />
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>Meeting time</FieldLabel>
              <NativeSelect defaultValue="08">
                <NativeSelectGroup label="Morning">
                  <NativeSelectOption value="07">07:00</NativeSelectOption>
                  <NativeSelectOption value="08">08:00</NativeSelectOption>
                </NativeSelectGroup>
                <NativeSelectGroup label="Evening">
                  <NativeSelectOption value="18">18:00</NativeSelectOption>
                  <NativeSelectOption value="21">21:00</NativeSelectOption>
                </NativeSelectGroup>
              </NativeSelect>
            </Field>
          </div>
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
