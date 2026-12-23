import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import decimalSteps from "../../examples/number-input/DecimalSteps.tsx?example"
import states from "../../examples/number-input/States.tsx?example"
import wholeNumbers from "../../examples/number-input/WholeNumbers.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Number input",
  group: "Forms",
  order: 7,
  lead: "A number field with steppers and scrubbing.",
  uses: ["@ui-sdk/react/number-input", "torph"]
}

const PROPS = [
  { name: "value / defaultValue", type: "number | null", description: "null is an empty field." },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Each valid keystroke and each step."
  },
  {
    name: "onValueCommit",
    type: "(value, details) => void",
    description: "Once the interaction ends. Save here."
  },
  {
    name: "min / max / step",
    type: "number",
    description: "Typed values clamp and snap on commit."
  },
  { name: "largeStep / smallStep", type: "number", description: "Shift and Alt steps." },
  {
    name: "format",
    type: "Intl.NumberFormatOptions",
    description: "How the value shows and parses."
  },
  { name: "unit", type: "string", description: "Text after the number; drag it to scrub." },
  {
    name: "wheel",
    type: "boolean",
    default: "false",
    description: "Lets the mouse wheel step the value while the field has focus."
  },
  { name: "disabled / readOnly", type: "boolean", default: "false", description: "Or from the surrounding Field." },
  { name: "locale", type: "string", description: "Formats and reads typed numbers. Defaults to the page's lang." },
  { name: "name", type: "string", description: "Submits the plain number, like 1234.5." },
  { name: "placeholder", type: "string", description: "Shown while the field is empty." },
  { name: "aria-label", type: "string", description: "Names the field when there is no FieldLabel." }
] as const

export default function NumberInputPage() {
  return (
    <>
      <Section title="Decimal steps">
        <Preview example={decimalSteps} />
      </Section>

      <Section title="Whole numbers">
        <Preview example={wholeNumbers} />
      </Section>

      <Section title="States">
        <Preview example={states} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
