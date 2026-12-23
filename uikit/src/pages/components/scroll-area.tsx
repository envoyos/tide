import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import horizontal from "../../examples/scroll-area/Horizontal.tsx?example"
import vertical from "../../examples/scroll-area/Vertical.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Scroll area",
  group: "Layout",
  order: 2,
  lead: "Custom scrollbars that fade when idle.",
  uses: ["@ui-sdk/react/scroll-area"]
}

const PROPS = [
  {
    name: "orientation",
    type: "\"vertical\" | \"horizontal\" | \"both\"",
    default: "\"vertical\"",
    description: "Which scrollbars to draw."
  },
  {
    name: "type",
    type: "\"auto\" | \"always\" | \"scroll\" | \"hover\"",
    default: "\"hover\"",
    description: "When scrollbars show."
  },
  {
    name: "fade",
    type: "boolean",
    default: "true",
    description: "Mask the edges content hides behind."
  },
  {
    name: "scrollHideDelay",
    type: "number",
    description: "How long bars linger after scrolling, in ms."
  },
  {
    name: "stickToEnd",
    type: "boolean",
    default: "false",
    description: "Start at the bottom and follow new content, like a chat or a log. Scrolling up lets go."
  },
  { name: "viewportClassName", type: "string", description: "Classes for the scrolling element." }
] as const

export default function ScrollAreaPage() {
  return (
    <>
      <Section title="Vertical">
        <Preview height="lg" example={vertical} />
      </Section>

      <Section title="Horizontal">
        <Preview example={horizontal} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
