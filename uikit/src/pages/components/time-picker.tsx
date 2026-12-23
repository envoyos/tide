import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import basic from "../../examples/time-picker/Basic.tsx?example"
import disabledTimes from "../../examples/time-picker/DisabledTimes.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Time picker",
  group: "Forms",
  order: 19,
  lead: "Pick a time of day on a 24-hour clock, every quarter hour.",
  uses: ["@ui-sdk/react/select"]
}

const PROPS = [
  { name: "value", type: "number | null", description: "Minutes after midnight; null before one is chosen." },
  { name: "onValueChange", type: "(minutes) => void", description: "Runs with the minutes after midnight chosen." },
  {
    name: "step",
    type: "number",
    default: "15",
    description: "Whole minutes between the times offered. A value between them is listed too."
  },
  { name: "hourCycle", type: "12 | 24", default: "24", description: "Names times \"21:30\" or \"9:30 PM\"." },
  {
    name: "isDisabled",
    type: "(minutes) => boolean",
    description: "Times that can't be chosen. They stay in the list, dimmed, so the day keeps its shape."
  },
  { name: "placeholder", type: "string", default: "\"Time\"", description: "Shown before a time is chosen." },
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
          The schedule dialog dims the times already past and, for a reply, those after it expires. A popover on
          desktop, a sheet on small touch screens.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
