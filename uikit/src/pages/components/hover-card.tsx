import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import memberPreview from "../../examples/hover-card/MemberPreview.tsx?example"
import withArrow from "../../examples/hover-card/WithArrow.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Hover card",
  group: "Overlays",
  order: 7,
  lead: "A preview that opens when someone pauses on a link.",
  uses: ["@ui-sdk/react/hover-card"]
}

const PROPS = [
  {
    name: "delay",
    type: "number",
    default: "500",
    description: "Milliseconds before it opens on hover or focus."
  },
  {
    name: "closeDelay",
    type: "number",
    default: "150",
    description: "Delay before it closes."
  },
  {
    name: "href",
    type: "string",
    description: "On HoverCardTrigger: renders a link."
  },
  {
    name: "side / sideOffset",
    type: "Side / number",
    default: "\"bottom\" / 10",
    description: "On HoverCardContent."
  },
  { name: "arrow", type: "boolean", default: "false", description: "On HoverCardContent." }
] as const

export default function HoverCardPage() {
  return (
    <>
      <Section title="Member preview">
        <Preview example={memberPreview} />
        <Note>
          Everything in the card must also be on the page the link opens.
        </Note>
      </Section>

      <Section title="With an arrow">
        <Preview example={withArrow} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
