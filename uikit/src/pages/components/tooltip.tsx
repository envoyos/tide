import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import avatars from "../../examples/tooltip/Avatars.tsx?example"
import basic from "../../examples/tooltip/Basic.tsx?example"
import copyFeedback from "../../examples/tooltip/CopyFeedback.tsx?example"
import longText from "../../examples/tooltip/LongText.tsx?example"
import shortcut from "../../examples/tooltip/Shortcut.tsx?example"
import sides from "../../examples/tooltip/Sides.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Tooltip",
  group: "Overlays",
  order: 5,
  lead: "A short label shown on hover or focus.",
  uses: ["@ui-sdk/react/tooltip", "torph"]
}

const PROPS = [
  {
    name: "delay",
    type: "number",
    default: "450",
    description: "Milliseconds the pointer rests before it opens."
  },
  {
    name: "closeDelay",
    type: "number",
    default: "80",
    description: "Grace period after the pointer leaves."
  },
  {
    name: "shortcut",
    type: "string",
    description: "A key hint like \"mod+k\"."
  },
  {
    name: "closeOnPress",
    type: "boolean",
    default: "true",
    description: "False keeps it open so the text can change, like Copied."
  },
  {
    name: "toggleable",
    type: "boolean",
    default: "false",
    description: "Press to show on touch screens, for info buttons."
  },
  {
    name: "side",
    type: "Side",
    default: "\"top\"",
    description: "On TooltipContent: preferred side."
  },
  {
    name: "arrow / showShortcut",
    type: "boolean",
    default: "false",
    description: "On TooltipContent."
  }
] as const

export default function TooltipPage() {
  return (
    <>
      <Section title="Basic">
        <Preview example={basic} />
      </Section>

      <Section title="With a shortcut">
        <Preview example={shortcut} />
        <Note>A tooltip only shows the keys and sets aria-keyshortcuts. Your app binds the keys.</Note>
      </Section>

      <Section title="Sides and arrow">
        <Preview example={sides} />
      </Section>

      <Section title="On avatars">
        <Preview example={avatars} />
      </Section>

      <Section title="Long text">
        <Preview example={longText} />
      </Section>

      <Section title="Feedback in place">
        <Preview example={copyFeedback} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
