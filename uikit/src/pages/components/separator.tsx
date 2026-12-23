import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import horizontal from "../../examples/separator/Horizontal.tsx?example"
import vertical from "../../examples/separator/Vertical.tsx?example"
import withLabel from "../../examples/separator/WithLabel.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Separator",
  group: "Layout",
  order: 1,
  lead: "A hairline between groups. Use sparingly.",
  uses: ["@ui-sdk/react/separator"]
}

const PROPS = [
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Vertical takes the row's height."
  },
  { name: "label", type: "ReactNode", description: "Text in the middle of a horizontal rule." },
  {
    name: "decorative",
    type: "boolean",
    default: "false",
    description: "Hide the line from screen readers when it is only visual."
  }
] as const

export default function SeparatorPage() {
  return (
    <>
      <Section title="Horizontal">
        <Preview example={horizontal} />
      </Section>

      <Section title="Vertical">
        <Preview example={vertical} />
      </Section>

      <Section title="With a label">
        <Preview example={withLabel} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
