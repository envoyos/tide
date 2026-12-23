import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import cards from "../../examples/radio-group/Cards.tsx?example"
import defaultExample from "../../examples/radio-group/Default.tsx?example"
import states from "../../examples/radio-group/States.tsx?example"
import trailingValue from "../../examples/radio-group/TrailingValue.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Radio group",
  group: "Forms",
  order: 10,
  lead: "Pick one option from a list.",
  uses: ["@ui-sdk/react/radio", "web-haptics"]
}

const PROPS = [
  {
    name: "value / defaultValue",
    type: "string | null",
    description: "The checked radio's value."
  },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Runs when selection changes."
  },
  { name: "loop", type: "boolean", default: "true", description: "Arrow keys wrap around." },
  {
    name: "disabled / readOnly",
    type: "boolean",
    default: "false",
    description: "Disabled skips the radios; read-only keeps them focusable but fixed."
  },
  { name: "required", type: "boolean", default: "false", description: "Blocks the form until one is checked." },
  { name: "name", type: "string", description: "The name the value submits under." },
  { name: "Radio value", type: "string", description: "Required on each Radio and RadioCard." },
  {
    name: "RadioCard title / description / trailing / icon",
    type: "ReactNode",
    description: "The row's content."
  }
] as const

export default function RadioGroupPage() {
  return (
    <>
      <Section title="Default">
        <Preview example={defaultExample} />
      </Section>

      <Section title="States">
        <Preview example={states} />
      </Section>

      <Section title="Cards">
        <Preview height="lg" example={cards} />
      </Section>

      <Section title="With a trailing value">
        <Preview height="lg" example={trailingValue} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
