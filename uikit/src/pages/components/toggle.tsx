import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import fill from "../../examples/toggle/Fill.tsx?example"
import group from "../../examples/toggle/Group.tsx?example"
import iconOnly from "../../examples/toggle/IconOnly.tsx?example"
import off from "../../examples/toggle/Off.tsx?example"
import variants from "../../examples/toggle/Variants.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Toggle",
  group: "Forms",
  order: 12,
  lead: "A button that stays pressed.",
  uses: ["@ui-sdk/react/toggle", "web-haptics"]
}

const PROPS = [
  {
    name: "pressed / defaultPressed",
    type: "boolean",
    description: "Controlled or starting state."
  },
  {
    name: "onPressedChange",
    type: "(pressed, details) => void",
    description: "Also plays a selection haptic."
  },
  {
    name: "variant",
    type: "\"ghost\" | \"outline\" | \"solid\" | \"fill\"",
    default: "\"ghost\"",
    description: "How the pressed state shows. Fill fills the icon in."
  },
  {
    name: "tone",
    type: "\"accent\" | \"danger\" | \"warning\"",
    default: "\"accent\"",
    description: "The colour of a fill toggle's icon."
  },
  { name: "size", type: "\"sm\" | \"md\" | \"lg\"", default: "\"md\"", description: "32, 40 or 48px." },
  {
    name: "ToggleGroup multiple",
    type: "boolean",
    default: "false",
    description: "Allow several pressed at once."
  },
  {
    name: "ToggleGroup value / defaultValue",
    type: "string[]",
    description: "The pressed toggles' values."
  }
] as const

export default function TogglePage() {
  return (
    <>
      <Section title="Variants">
        <Preview example={variants} />
      </Section>

      <Section title="Off">
        <Preview example={off} />
      </Section>

      <Section
        title="Fill"
        lead="Outlined when off, filled in its tone when on."
      >
        <Preview example={fill} />
      </Section>

      <Section title="Icon only">
        <Preview example={iconOnly} />
      </Section>

      <Section title="Group">
        <Preview example={group} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
