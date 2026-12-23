import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import cards from "../../examples/accordion/Cards.tsx?example"
import grouped from "../../examples/accordion/Grouped.tsx?example"
import plain from "../../examples/accordion/Plain.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Accordion",
  group: "Display",
  order: 6,
  lead: "Stacked panels that open one at a time or together.",
  uses: ["@ui-sdk/react/accordion"]
}

const PROPS = [
  {
    name: "variant",
    type: "\"cards\" | \"grouped\" | \"plain\"",
    default: "\"cards\"",
    description: "FAQ pills, a settings card, or bare rows."
  },
  {
    name: "multiple",
    type: "boolean",
    default: "false",
    description: "Allow several items open at once."
  },
  {
    name: "collapsible",
    type: "boolean",
    default: "true",
    description: "Let the only open item close."
  },
  { name: "defaultValue", type: "string[]", description: "Items open at first." },
  { name: "value / onValueChange", type: "string[]", description: "Control which items are open." },
  {
    name: "disabled",
    type: "boolean",
    default: "false",
    description: "Accordion or AccordionItem: stop every item, or one, from opening."
  },
  {
    name: "keepMounted",
    type: "boolean",
    default: "false",
    description: "Keep closed panels in the page."
  },
  {
    name: "hiddenUntilFound",
    type: "boolean",
    default: "false",
    description: "Let find in page reach closed panels and open them."
  },
  { name: "icon", type: "ReactNode", description: "AccordionTrigger: replaces the plus." }
] as const

export default function AccordionPage() {
  return (
    <>
      <Section title="Cards">
        <Preview height="xl" example={cards} />
      </Section>

      <Section title="Grouped">
        <Preview height="xl" example={grouped} />
      </Section>

      <Section title="Plain">
        <Preview height="lg" example={plain} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
