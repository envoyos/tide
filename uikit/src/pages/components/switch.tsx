import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import inList from "../../examples/switch/InList.tsx?example"
import sizes from "../../examples/switch/Sizes.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Switch",
  group: "Forms",
  order: 11,
  lead: "Turns a setting on or off.",
  uses: ["@ui-sdk/react/switch", "web-haptics", "torph"]
}

const PROPS = [
  {
    name: "checked / defaultChecked",
    type: "boolean",
    description: "Controlled or starting state."
  },
  {
    name: "onCheckedChange",
    type: "(checked, details) => void",
    description: "Also plays a selection haptic."
  },
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "28×16, 34×20 or 44×26."
  },
  {
    name: "disabled / readOnly",
    type: "boolean",
    default: "false",
    description: "Native form behaviour."
  }
] as const

export default function SwitchPage() {
  return (
    <>
      <Section title="Sizes">
        <Preview example={sizes} />
      </Section>

      <Section title="In a list">
        <Preview height="lg" example={inList} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
