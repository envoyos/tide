import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import determinate from "../../examples/progress/Determinate.tsx?example"
import failedStep from "../../examples/progress/FailedStep.tsx?example"
import indeterminate from "../../examples/progress/Indeterminate.tsx?example"
import sizesAndTones from "../../examples/progress/SizesAndTones.tsx?example"
import steps from "../../examples/progress/Steps.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Progress",
  group: "Feedback",
  order: 1,
  lead: "Shows how far a task has come.",
  uses: ["@ui-sdk/react/progress", "motion"]
}

const PROPS = [
  { name: "value", type: "number | null", description: "Progress: null is indeterminate." },
  { name: "label", type: "ReactNode", description: "Progress: visible name." },
  {
    name: "showValue",
    type: "boolean",
    default: "false",
    description: "Progress: formatted value on the right."
  },
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "Progress: 4, 6 or 10px track."
  },
  {
    name: "tone",
    type: "\"ink\" | \"accent\" | \"valid\"",
    default: "\"accent\"",
    description: "Progress: fill colour while running."
  },
  {
    name: "steps",
    type: "Step[]",
    description: "ProgressSteps: id, label, meta and status."
  }
] as const

export default function ProgressPage() {
  return (
    <>
      <Section title="Steps">
        <Preview height="lg" example={steps} />
      </Section>

      <Section title="Determinate">
        <Preview example={determinate} />
      </Section>

      <Section title="Sizes and tones">
        <Preview example={sizesAndTones} />
      </Section>

      <Section title="A failed step">
        <Preview height="lg" example={failedStep} />
      </Section>

      <Section title="Indeterminate">
        <Preview example={indeterminate} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
