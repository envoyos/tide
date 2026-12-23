import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import longContent from "../../examples/sheet/LongContent.tsx?example"
import sides from "../../examples/sheet/Sides.tsx?example"
import widths from "../../examples/sheet/Widths.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Sheet",
  group: "Overlays",
  order: 4,
  lead: "A panel that slides in from an edge.",
  uses: ["@ui-sdk/react/drawer"]
}

const PROPS = [
  {
    name: "Sheet side",
    type: "\"right\" | \"left\" | \"top\" | \"bottom\" | \"start\" | \"end\"",
    default: "\"right\"",
    description: "The edge it slides from."
  },
  {
    name: "SheetContent size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "Width of side sheets."
  },
  { name: "SheetContent showClose", type: "boolean", default: "true", description: "The corner close button." },
  { name: "SheetContent grip", type: "boolean", default: "false", description: "Drawer's grabber, for bottom sheets." },
  {
    name: "SheetClose action",
    type: "(event, details) => unknown",
    description: "Runs first. A Promise keeps the sheet open until it settles."
  },
  {
    name: "SheetClose block",
    type: "boolean",
    default: "false",
    description: "Stack footer buttons on bottom sheets."
  }
] as const

export default function SheetPage() {
  return (
    <>
      <Section title="Sides">
        <Preview height="lg" example={sides} />
      </Section>

      <Section title="Widths">
        <Preview height="lg" example={widths} />
      </Section>

      <Section title="Long content">
        <Preview example={longContent} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
