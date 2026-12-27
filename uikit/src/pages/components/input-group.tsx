import { Field, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { AtSignIcon, GlobeIcon, SearchIcon } from "@envoyos/tide-ui/icons"
import { InputAddon, InputClear, InputGroup, InputGroupInput, InputIcon } from "@envoyos/tide-ui/input"

import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import iconAndClear from "../../examples/input-group/IconAndClear.tsx?example"
import suffix from "../../examples/input-group/Suffix.tsx?example"
import withButton from "../../examples/input-group/WithButton.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Input group",
  group: "Forms",
  order: 2,
  lead: "Icons, text and buttons inside one input.",
  uses: ["@ui-sdk/react/input"]
}

const PROPS = [
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "On InputGroup: matches Input sizes."
  },
  {
    name: "InputGroupInput",
    type: "component",
    description: "A bare input that fills the remaining width."
  },
  {
    name: "InputAddon",
    type: "component",
    description: "Quiet text, like a unit after a number."
  },
  { name: "InputIcon", type: "component", description: "A leading icon that darkens on focus." },
  {
    name: "InputClear",
    type: "component",
    description: "Pops in while there is text; empties and refocuses the input."
  }
] as const

export default function InputGroupPage() {
  return (
    <>
      <Section title="Suffix">
        <Preview example={suffix} />
      </Section>

      <Section title="Icon and clear">
        <Preview height="lg" example={iconAndClear} />
      </Section>

      <Section title="With a button">
        <Preview height="lg" example={withButton} />
      </Section>

      <Section title="Prefix and sizes">
        <Preview>
          <div className="flex w-full max-w-96 flex-col gap-4">
            <InputGroup size="sm">
              <InputAddon>https://</InputAddon>
              <InputGroupInput placeholder="example.com" aria-label="Website, small" />
            </InputGroup>
            <InputGroup>
              <InputIcon>
                <GlobeIcon />
              </InputIcon>
              <InputAddon>https://</InputAddon>
              <InputGroupInput placeholder="example.com" aria-label="Website" />
            </InputGroup>
            <InputGroup size="lg">
              <InputGroupInput placeholder="0.00" inputMode="decimal" className="tabular" aria-label="Amount" />
              <InputAddon>USD</InputAddon>
            </InputGroup>
          </div>
        </Preview>
      </Section>

      <Section title="States">
        <Preview>
          <div className="grid w-full max-w-[560px] grid-cols-1 gap-5 sm:grid-cols-2">
            <Field invalid>
              <FieldLabel>Username</FieldLabel>
              <InputGroup>
                <InputAddon>@</InputAddon>
                <InputGroupInput defaultValue="elin sato" />
                <InputClear />
              </InputGroup>
              <FieldError>Usernames can't contain spaces</FieldError>
            </Field>
            <Field disabled>
              <FieldLabel>Disabled</FieldLabel>
              <InputGroup>
                <InputAddon>@</InputAddon>
                <InputGroupInput defaultValue="admin" />
              </InputGroup>
            </Field>
            <Field>
              <FieldLabel>Read-only</FieldLabel>
              <InputGroup>
                <InputIcon>
                  <AtSignIcon />
                </InputIcon>
                <InputGroupInput readOnly defaultValue="gabe_stone" />
              </InputGroup>
            </Field>
            <Field>
              <FieldLabel>Long value with clear</FieldLabel>
              <InputGroup>
                <InputIcon>
                  <SearchIcon />
                </InputIcon>
                <InputGroupInput defaultValue="design tokens spacing scale radius typography motion" />
                <InputClear />
              </InputGroup>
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
