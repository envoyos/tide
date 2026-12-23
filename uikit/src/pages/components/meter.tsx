import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import bare from "../../examples/meter/Bare.tsx?example"
import changing from "../../examples/meter/Changing.tsx?example"
import thresholds from "../../examples/meter/Thresholds.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Meter",
  group: "Feedback",
  order: 5,
  lead: "A reading inside a known range.",
  uses: ["@ui-sdk/react/meter"]
}

const PROPS = [
  { name: "value", type: "number", description: "The reading." },
  { name: "min / max", type: "number", default: "0 / 100", description: "The range." },
  { name: "label", type: "ReactNode", description: "Visible name." },
  {
    name: "showValue",
    type: "boolean",
    default: "true",
    description: "Formatted value on the right."
  },
  {
    name: "warnAt / dangerAt",
    type: "number",
    default: "0.75 / 0.9",
    description: "Fractions of the range where the color changes."
  },
  {
    name: "format",
    type: "Intl.NumberFormatOptions | (value) => string",
    default: "{ style: \"percent\" }",
    description: "How the value reads, on screen and for screen readers."
  },
  {
    name: "locale",
    type: "string",
    description: "The locale the value is formatted in. Defaults to the page's lang."
  },
  {
    name: "getValueLabel",
    type: "(value, details) => string",
    description: "What screen readers announce when the formatted value says too little, like \"3 of 12 files\"."
  }
] as const

export default function MeterPage() {
  return (
    <>
      <Section title="Thresholds">
        <Preview height="lg" example={thresholds} />
      </Section>

      <Section title="Changing">
        <Preview example={changing} />
      </Section>

      <Section title="Bare" lead="Name it with aria-label.">
        <Preview example={bare} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
