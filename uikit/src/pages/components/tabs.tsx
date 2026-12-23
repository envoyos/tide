import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import manyTabs from "../../examples/tabs/ManyTabs.tsx?example"
import pill from "../../examples/tabs/Pill.tsx?example"
import underline from "../../examples/tabs/Underline.tsx?example"
import withIcons from "../../examples/tabs/WithIcons.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Tabs",
  group: "Navigation",
  order: 1,
  lead: "Switch between views of the same content.",
  uses: ["@ui-sdk/react/tabs"]
}

const PROPS = [
  { name: "value / defaultValue", type: "string | null", description: "The selected tab." },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Runs when the selection wants to change."
  },
  {
    name: "activation",
    type: "\"automatic\" | \"manual\"",
    default: "\"automatic\"",
    description: "Whether arrow keys select or only focus."
  },
  {
    name: "loop",
    type: "boolean",
    default: "true",
    description: "Wrap arrow keys from the last tab to the first."
  },
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Which arrow keys move between tabs. The list always lays tabs out in a row."
  },
  {
    name: "variant",
    type: "\"underline\" | \"pill\"",
    default: "\"underline\"",
    description: "On TabsList: a hairline with an ink bar, or a segmented track."
  },
  {
    name: "TabsPanels",
    type: "component",
    description: "Wraps the panels in one grid cell, so panels kept mounted stack in place. Switching does not animate."
  },
  {
    name: "disabled",
    type: "boolean",
    description: "On TabsTab: focusable but can't be selected."
  }
] as const

export default function TabsPage() {
  return (
    <>
      <Section title="Underline">
        <Preview height="lg" example={underline} />
      </Section>

      <Section title="Pill">
        <Preview example={pill} />
      </Section>

      <Section title="Many tabs">
        <Preview example={manyTabs} />
      </Section>

      <Section title="With icons">
        <Preview example={withIcons} />
      </Section>

      <Section title="Guidance">
        <Note tone="do">
          Keep tab labels to one or two words. They're names of places, not instructions.
        </Note>
        <Note tone="dont">
          Don't use tabs for steps in a flow. People expect to jump between tabs freely.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
