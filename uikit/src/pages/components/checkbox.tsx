import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import group from "../../examples/checkbox/Group.tsx?example"
import states from "../../examples/checkbox/States.tsx?example"
import withLabel from "../../examples/checkbox/WithLabel.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Checkbox",
  group: "Forms",
  order: 9,
  lead: "Toggles one option, or a group.",
  uses: ["@ui-sdk/react/checkbox", "motion", "web-haptics", "torph"]
}

const PROPS = [
  {
    name: "checked / defaultChecked",
    type: "boolean | \"indeterminate\"",
    description: "Controlled or starting state."
  },
  {
    name: "onCheckedChange",
    type: "(checked, details) => void",
    description: "Also plays a selection haptic."
  },
  {
    name: "parent",
    type: "boolean",
    description: "Inside a CheckboxGroup: checks or clears all, and shows mixed."
  },
  {
    name: "disabled / readOnly / required",
    type: "boolean",
    default: "false",
    description: "Native form behavior."
  },
  { name: "name / value", type: "string", description: "What it submits while checked." },
  {
    name: "CheckboxGroup value / defaultValue",
    type: "string[]",
    description: "The checked boxes' values, controlled or starting."
  },
  { name: "CheckboxGroup onValueChange", type: "(value, details) => void", description: "Runs when a box changes." },
  {
    name: "CheckboxGroup allValues",
    type: "string[]",
    description: "Every value the parent checks. Pass it so the parent renders right on the server."
  }
] as const

export default function CheckboxPage() {
  return (
    <>
      <Section title="States">
        <Preview example={states} />
      </Section>

      <Section title="With a label">
        <Preview height="lg" example={withLabel} />
      </Section>

      <Section title="Group with a parent">
        <Preview height="lg" example={group} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
