import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import defaultInput from "../../examples/input/Default.tsx?example"
import helpAndErrors from "../../examples/input/HelpAndErrors.tsx?example"
import sizes from "../../examples/input/Sizes.tsx?example"
import states from "../../examples/input/States.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Input",
  group: "Forms",
  order: 1,
  lead: "A text field.",
  uses: ["@ui-sdk/react/input", "torph"]
}

const PROPS = [
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "36, 48 or 56px tall."
  },
  { name: "value", type: "string", description: "The value, for a controlled field." },
  {
    name: "defaultValue",
    type: "string",
    description: "The starting value."
  },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Runs when the value changes."
  },
  { name: "disabled", type: "boolean", default: "false", description: "Dims it and stops input." },
  {
    name: "readOnly",
    type: "boolean",
    default: "false",
    description: "Focusable and submitted, but fixed."
  },
  {
    name: "aria-invalid",
    type: "boolean",
    description: "Set by a Field when invalid; tints the well red."
  }
] as const

export default function InputPage() {
  return (
    <>
      <Section title="Default">
        <Preview example={defaultInput} />
      </Section>

      <Section title="Sizes">
        <Preview example={sizes} />
      </Section>

      <Section title="States">
        <Preview example={states} />
      </Section>

      <Section title="With help and errors">
        <Preview example={helpAndErrors} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
