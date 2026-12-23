import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import inline from "../../examples/command/Inline.tsx?example"
import palette from "../../examples/command/Palette.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Command",
  group: "Menus",
  order: 4,
  lead: "A searchable palette of commands.",
  uses: ["@ui-sdk/react/command", "@ui-sdk/react/dialog", "motion"]
}

const PROPS = [
  {
    name: "onAction",
    type: "(value, details) => unknown",
    description: "On Command: runs the chosen command."
  },
  {
    name: "filter",
    type: "\"fuzzy\" | \"contains\" | \"startsWith\" | false | fn",
    default: "\"fuzzy\"",
    description: "On Command: how typing narrows the list. False keeps every item, for results a server filtered."
  },
  {
    name: "autoHighlight",
    type: "boolean",
    default: "true",
    description: "On Command: highlight the best match so Enter runs it."
  },
  {
    name: "keywords",
    type: "string[]",
    description: "On CommandItem: extra words the search matches."
  },
  {
    name: "shortcut (item)",
    type: "string",
    description: "On CommandItem: runs it, and shows the keys."
  },
  { name: "icon", type: "ReactNode", description: "On CommandItem: shown in a 28px tile." },
  {
    name: "shortcut (dialog)",
    type: "string",
    default: "\"mod+k\"",
    description: "On CommandDialog: opens the palette from anywhere."
  },
  {
    name: "trigger",
    type: "ReactNode",
    default: "\"Search…\"",
    description: "On CommandDialog: the trigger's label."
  },
  {
    name: "label",
    type: "string",
    default: "\"Search\"",
    description: "On CommandDialog: the dialog's name for screen readers."
  }
] as const

export default function CommandPage() {
  return (
    <>
      <Section title="Palette" lead="Press ⌘K or Ctrl+K.">
        <Preview example={palette} />
      </Section>

      <Section title="Inline">
        <Preview example={inline} height="xl" />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
