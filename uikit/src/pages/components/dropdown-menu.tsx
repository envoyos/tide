import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import accountMenu from "../../examples/dropdown-menu/AccountMenu.tsx?example"
import actions from "../../examples/dropdown-menu/Actions.tsx?example"
import alignment from "../../examples/dropdown-menu/Alignment.tsx?example"
import checkboxesAndRadios from "../../examples/dropdown-menu/CheckboxesAndRadios.tsx?example"
import darkTone from "../../examples/dropdown-menu/DarkTone.tsx?example"
import longMenus from "../../examples/dropdown-menu/LongMenus.tsx?example"
import submenus from "../../examples/dropdown-menu/Submenus.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Dropdown menu",
  group: "Menus",
  order: 1,
  lead: "A menu of actions that opens from a trigger.",
  uses: ["@ui-sdk/react/menu", "web-haptics"]
}

const PROPS = [
  {
    name: "presentation",
    type: "\"popover\" | \"sheet\" | \"auto\"",
    default: "\"auto\"",
    description: "On DropdownMenu: a bottom sheet on touch screens."
  },
  {
    name: "tone",
    type: "\"theme\" | \"dark\"",
    default: "\"theme\"",
    description: "On DropdownMenuContent: keeps the menu dark in both themes."
  },
  {
    name: "onAction",
    type: "(value, details) => unknown",
    description: "On DropdownMenu: runs with the chosen value."
  },
  {
    name: "icon",
    type: "ReactNode",
    description: "On items: an icon before the label."
  },
  {
    name: "shortcut",
    type: "string",
    description:
      "On items: the keys to show. Bind them yourself for composed items. Data menus run them, even while closed."
  },
  {
    name: "destructive",
    type: "boolean",
    default: "false",
    description: "On items: red styling for destructive actions."
  },
  {
    name: "closeOnSelect",
    type: "boolean",
    description: "Checkbox and radio items stay open by default."
  },
  {
    name: "side / align / sideOffset",
    type: "Side / Align / number",
    default: "\"bottom\" / \"center\" / 6",
    description: "On DropdownMenuContent."
  }
] as const

export default function DropdownMenuPage() {
  return (
    <>
      <Section title="Actions">
        <Preview example={actions} />
      </Section>

      <Section title="Account menu">
        <Preview example={accountMenu} />
      </Section>

      <Section title="Checkboxes and radios">
        <Preview height="lg" example={checkboxesAndRadios} />
      </Section>

      <Section title="Alignment">
        <Preview example={alignment} />
      </Section>

      <Section title="Submenus">
        <Preview example={submenus} />
      </Section>

      <Section title="Long menus">
        <Preview example={longMenus} />
      </Section>

      <Section title="Dark tone">
        <Preview example={darkTone} stage="dots" />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
