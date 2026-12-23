import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import controlled from "../../examples/slider/Controlled.tsx?example"
import disabled from "../../examples/slider/Disabled.tsx?example"
import range from "../../examples/slider/Range.tsx?example"
import single from "../../examples/slider/Single.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Slider",
  group: "Forms",
  order: 14,
  lead: "Pick a number or range by dragging.",
  uses: ["@ui-sdk/react/slider", "web-haptics", "torph"]
}

const PROPS = [
  {
    name: "value / defaultValue",
    type: "number | number[]",
    description: "One number per thumb; two make a range."
  },
  { name: "onValueChange", type: "(value, details) => void", description: "Every step of a drag." },
  {
    name: "onValueCommit",
    type: "(value, details) => void",
    description: "When the drag ends; also a selection haptic."
  },
  { name: "min / max / step / largeStep", type: "number", description: "Bounds and increments." },
  {
    name: "format",
    type: "Intl.NumberFormatOptions | (value) => string",
    description: "What screen readers hear for the value. Pass the same format as formatValue."
  },
  { name: "formatValue", type: "(value: number) => string", description: "What the bubble shows." },
  {
    name: "thumbLabels",
    type: "readonly string[]",
    default: "[\"Value\", \"End\"]",
    description: "Accessible names, one per thumb."
  },
  {
    name: "minStepsBetweenThumbs",
    type: "number",
    description: "How many steps apart the thumbs of a range stay."
  },
  { name: "disabled", type: "boolean", description: "Or from the surrounding Field." }
] as const

export default function SliderPage() {
  return (
    <>
      <Section title="Single">
        <Preview example={single} />
      </Section>

      <Section title="Range">
        <Preview example={range} />
      </Section>

      <Section title="Controlled">
        <Preview example={controlled} />
      </Section>

      <Section title="Disabled">
        <Preview example={disabled} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
