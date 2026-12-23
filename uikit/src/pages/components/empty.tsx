import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import compact from "../../examples/empty/Compact.tsx?example"
import withActions from "../../examples/empty/WithActions.tsx?example"
import withIcon from "../../examples/empty/WithIcon.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Empty",
  group: "Feedback",
  order: 6,
  lead: "Shows the next step when there is nothing yet."
}

const PROPS = [
  { name: "title", type: "ReactNode", description: "What's missing, in a few words." },
  { name: "description", type: "ReactNode", description: "Only if the fix isn't obvious." },
  { name: "icon", type: "ReactNode", description: "A lucide icon in a soft circle, where it helps." },
  { name: "actions", type: "ReactNode", description: "The next step." }
] as const

export default function EmptyPage() {
  return (
    <>
      <Section title="With actions">
        <Preview height="xl" example={withActions} />
      </Section>

      <Section title="With an icon">
        <Preview height="xl" example={withIcon} />
      </Section>

      <Section title="Compact">
        <Preview height="lg" example={compact} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
