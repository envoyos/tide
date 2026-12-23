import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import basic from "../../examples/menubar/Basic.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Menubar",
  group: "Menus",
  order: 3,
  lead: "A row of menus, navigated with arrow keys.",
  uses: ["@ui-sdk/react/menubar", "@ui-sdk/react/menu"]
}

const PROPS = [
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Which arrow keys move between menus."
  },
  {
    name: "loop",
    type: "boolean",
    default: "true",
    description: "Wrap from the last menu to the first."
  },
  { name: "disabled", type: "boolean", default: "false", description: "Disable every trigger." },
  {
    name: "modal",
    type: "boolean | \"pointer\"",
    default: "\"pointer\"",
    description:
      "For menus that set none. \"pointer\" closes on an outside press. True also traps focus and locks scroll."
  }
] as const

export default function MenubarPage() {
  return (
    <>
      <Section title="Basic">
        <Preview example={basic} height="xl" className="items-start" />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
