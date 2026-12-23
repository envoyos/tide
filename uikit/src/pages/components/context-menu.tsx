import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import rightClick from "../../examples/context-menu/RightClick.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Context menu",
  group: "Menus",
  order: 2,
  lead: "A menu opened by right-click or long-press.",
  uses: ["@ui-sdk/react/menu", "web-haptics"]
}

const PROPS = [
  {
    name: "disabled",
    type: "boolean",
    default: "false",
    description: "On ContextMenuTrigger: leave the browser's own menu in place."
  },
  {
    name: "payload",
    type: "unknown",
    description: "On ContextMenuTrigger: data for the menu, like the row it belongs to."
  },
  {
    name: "tone",
    type: "\"theme\" | \"dark\"",
    default: "\"theme\"",
    description: "On ContextMenuContent: \"dark\" keeps it dark in both themes."
  }
] as const

export default function ContextMenuPage() {
  return (
    <>
      <Section title="Right-click a project">
        <Preview height="lg" example={rightClick} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
