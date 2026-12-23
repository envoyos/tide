import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import basic from "../../examples/navigation-menu/Basic.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Navigation menu",
  group: "Navigation",
  order: 2,
  lead: "Site navigation with panels that morph between triggers.",
  uses: ["@ui-sdk/react/navigation-menu"]
}

const PROPS = [
  { name: "value / defaultValue", type: "string | null", description: "The open item." },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Runs when an item wants to open or the open one to close."
  },
  {
    name: "openOnHover",
    type: "boolean",
    default: "true",
    description: "Open a panel when the pointer rests on its trigger. False makes a click-only menu."
  },
  {
    name: "delay / closeDelay",
    type: "number",
    default: "50 / 50",
    description: "Milliseconds before a panel opens on hover, and before it closes once the pointer leaves."
  },
  {
    name: "closeOnSelect",
    type: "boolean",
    default: "true",
    description: "Close the menu when a link is pressed. A link's own closeOnSelect wins."
  },
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Which arrow keys move between items, and where panels open."
  },
  {
    name: "sideOffset",
    type: "number",
    default: "8",
    description: "Gap between the list and the viewport."
  },
  {
    name: "title / description / icon",
    type: "ReactNode",
    description: "On NavigationMenuLink: the rich link layout."
  },
  { name: "current", type: "boolean", description: "On a link: marks the current page." },
  {
    name: "NavigationMenuTopLink",
    type: "component",
    description: "A plain link beside the triggers."
  }
] as const

export default function NavigationMenuPage() {
  return (
    <>
      <Section title="Basic">
        <Preview height="xl" className="items-start" example={basic} />
      </Section>

      <Section title="Guidance">
        <Note>
          Use it for site navigation: groups of ordinary links. For actions, use a dropdown menu.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
