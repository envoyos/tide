import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import longContent from "../../examples/alert/LongContent.tsx?example"
import tones from "../../examples/alert/Tones.tsx?example"
import withAction from "../../examples/alert/WithAction.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Alert",
  group: "Feedback",
  order: 2,
  lead: "An inline banner for something to know before acting."
}

const PROPS = [
  {
    name: "tone",
    type: "\"neutral\" | \"info\" | \"success\" | \"warning\" | \"danger\"",
    default: "\"neutral\"",
    description: "Colour, icon and live-region urgency."
  },
  { name: "title", type: "ReactNode", description: "Bold first line." },
  { name: "icon", type: "ReactNode | false", description: "Replaces the tone icon, or hides it." },
  { name: "action", type: "ReactNode", description: "A button on the right." }
] as const

export default function AlertPage() {
  return (
    <>
      <Section title="Tones">
        <Preview height="xl" example={tones} />
      </Section>

      <Section title="With an action">
        <Preview example={withAction} />
      </Section>

      <Section title="Long content and icons">
        <Preview height="xl" example={longContent} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
