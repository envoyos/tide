import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import defaultExample from "../../examples/segmented-control/Default.tsx?example"
import disabled from "../../examples/segmented-control/Disabled.tsx?example"
import sizesAndIcons from "../../examples/segmented-control/SizesAndIcons.tsx?example"
import switchingViews from "../../examples/segmented-control/SwitchingViews.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Segmented control",
  group: "Forms",
  order: 13,
  lead: "Pick one option from a short row.",
  uses: ["@ui-sdk/react/segmented-control", "web-haptics"]
}

const PROPS = [
  { name: "value / defaultValue", type: "string | null", description: "The checked item's value." },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Also plays a selection haptic."
  },
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "32, 40 or 48px tall."
  },
  {
    name: "block",
    type: "boolean",
    default: "false",
    description: "Fill the width; items share it equally."
  },
  { name: "disabled", type: "boolean", description: "On the control or on one item." },
  { name: "loop", type: "boolean", default: "true", description: "Arrow keys wrap from the last item to the first." }
] as const

export default function SegmentedControlPage() {
  return (
    <>
      <Section title="Default">
        {/* Top-aligned and tall enough for every project, so a shorter list never moves the control. */}
        <Preview height="xl" className="items-start" example={defaultExample} />
      </Section>

      <Section title="Disabled">
        <Preview example={disabled} />
      </Section>

      <Section title="Sizes and icons">
        <Preview example={sizesAndIcons} />
      </Section>

      <Section title="Switching views">
        <Preview height="lg" example={switchingViews} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
