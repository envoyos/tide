import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import basic from "../../examples/popover/Basic.tsx?example"
import inlineEditing from "../../examples/popover/InlineEditing.tsx?example"
import openOnHover from "../../examples/popover/OpenOnHover.tsx?example"
import withArrow from "../../examples/popover/WithArrow.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Popover",
  group: "Overlays",
  order: 4,
  lead: "Content anchored to its trigger.",
  uses: ["@ui-sdk/react/popover"]
}

const PROPS = [
  {
    name: "presentation",
    type: "\"popover\" | \"sheet\" | \"auto\"",
    default: "\"auto\"",
    description: "Sheet on small touch screens."
  },
  {
    name: "openOnHover",
    type: "boolean",
    default: "false",
    description: "Open when the pointer rests on the trigger."
  },
  {
    name: "delay / closeDelay",
    type: "number",
    default: "300 / 0",
    description: "With openOnHover: milliseconds before it opens, and before it closes once the pointer leaves."
  },
  {
    name: "dismissible",
    type: "boolean",
    default: "true",
    description: "Escape, an outside press and focus leaving can close it."
  },
  {
    name: "modal",
    type: "boolean | \"trap-focus\"",
    default: "false",
    description: "Trap focus and make the page inert."
  },
  {
    name: "bare",
    type: "boolean",
    default: "false",
    description: "On PopoverTrigger: no button look, for a custom trigger."
  },
  {
    name: "variant / size",
    type: "ButtonProps[\"variant\" | \"size\"]",
    default: "\"secondary\" / \"sm\"",
    description: "On PopoverClose. PopoverTrigger defaults to \"secondary\" too."
  },
  {
    name: "side / align",
    type: "Side / Align",
    default: "\"bottom\" / \"center\"",
    description: "On PopoverContent: where it opens."
  },
  {
    name: "sideOffset",
    type: "number",
    default: "8",
    description: "On PopoverContent: gap to the trigger."
  },
  {
    name: "arrow",
    type: "boolean",
    default: "false",
    description: "On PopoverContent: a pointer toward the trigger."
  },
  {
    name: "showClose",
    type: "boolean",
    default: "false",
    description: "On PopoverContent: a small corner close button."
  }
] as const

export default function PopoverPage() {
  return (
    <>
      <Section title="Basic">
        <Preview example={basic} />
      </Section>

      <Section title="With an arrow">
        <Preview example={withArrow} />
      </Section>

      <Section title="Inline editing">
        <Preview example={inlineEditing} />
      </Section>

      <Section title="Open on hover">
        <Preview example={openOnHover} />
        <Note>For a preview that only shows information, use Hover card.</Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
