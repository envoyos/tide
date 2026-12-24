import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import basic from "../../examples/time-picker/Basic.tsx?example"
import disabledTimes from "../../examples/time-picker/DisabledTimes.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Time picker",
  group: "Forms",
  order: 22,
  lead: "Pick a time of day from a list, on a 12- or 24-hour clock.",
  uses: ["@ui-sdk/react/select"]
}

const PROPS = [
  { name: "value", type: "number | null", description: "Minutes after midnight; null before one is chosen." },
  { name: "onValueChange", type: "(minutes) => void", description: "Runs with the minutes after midnight chosen." },
  { name: "step", type: "number", default: "15", description: "Minutes between the times offered." },
  {
    name: "isDisabled",
    type: "(minutes) => boolean",
    description: "Times that can't be chosen. They stay in the list, dimmed, so the day keeps its shape."
  },
  {
    name: "hourCycle",
    type: "\"h23\" | \"h12\"",
    default: "the FormatProvider's",
    description: "The clock the times are named on: \"21:30\" or \"9:30 PM\". Without it, the owner's clock."
  },
  {
    name: "shading",
    type: "(minutes) => number",
    description: "How good each time is, from 0 to 1. Each time gets a short bar, fuller for the better ones."
  },
  { name: "placeholder", type: "string", default: "\"Time\"", description: "Shown before a time is chosen." },
  { name: "disabled", type: "boolean", default: "false", description: "Turns off the whole picker." },
  {
    name: "aria-label",
    type: "string",
    default: "\"Time\"",
    description: "Names the picker. Say what the time is for."
  },
  { name: "size", type: "\"sm\" | \"md\" | \"lg\"", default: "\"md\"", description: "The field's height." }
] as const

export default function TimePickerPage() {
  return (
    <>
      <Section title="A time">
        <Preview height="lg" example={basic} />
      </Section>

      <Section title="Times that can't be chosen">
        <Preview height="lg" example={disabledTimes} />
        <Note>
          The schedule dialog dims the times already past and, for a reply, those after it expires. It opens as a
          popover on desktop and as a sheet on small touch screens.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
