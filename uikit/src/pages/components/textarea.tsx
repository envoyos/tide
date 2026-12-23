import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import autoResize from "../../examples/textarea/AutoResize.tsx?example"
import defaultExample from "../../examples/textarea/Default.tsx?example"
import states from "../../examples/textarea/States.tsx?example"
import submitShortcut from "../../examples/textarea/SubmitShortcut.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Textarea",
  group: "Forms",
  order: 3,
  lead: "A multi-line input that grows with its text.",
  uses: ["@ui-sdk/react/textarea", "torph"]
}

const PROPS = [
  {
    name: "autoResize",
    type: "boolean",
    default: "true",
    description: "Grow and shrink with the text."
  },
  {
    name: "submitShortcut",
    type: "\"enter\" | \"mod+enter\"",
    description: "Which keys submit; the other inserts a new line."
  },
  {
    name: "onSubmit",
    type: "(value, details) => void",
    description: "Runs on the submit shortcut instead of submitting the form."
  },
  { name: "value / defaultValue", type: "string", description: "Controlled or starting text." },
  { name: "disabled / readOnly", type: "boolean", default: "false", description: "Same as Input." }
] as const

export default function TextareaPage() {
  return (
    <>
      <Section title="Default">
        <Preview example={defaultExample} />
      </Section>

      <Section title="Auto-resize">
        <Preview example={autoResize} />
      </Section>

      <Section title="Submit with a shortcut">
        <Preview height="lg" example={submitShortcut} />
      </Section>

      <Section title="States">
        <Preview example={states} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
