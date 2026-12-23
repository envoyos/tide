import { DatePicker, DatePickerContent, DatePickerInput, DatePickerTrigger } from "@envoyos/tide-ui/date-picker"

import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import rangeWithPresets from "../../examples/date-picker/RangeWithPresets.tsx?example"
import single from "../../examples/date-picker/Single.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Date picker",
  group: "Forms",
  order: 21,
  lead: "Type a date or pick one.",
  uses: ["@ui-sdk/react/date-picker", "web-haptics"]
}

// Built from local parts: toISOString would give tomorrow's date to evenings west of UTC.
function isoIn(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

const TODAY = isoIn(0)

const PROPS = [
  {
    name: "mode",
    type: "\"single\" | \"range\"",
    default: "\"single\"",
    description: "Range renders an input for each end."
  },
  { name: "value / defaultValue", type: "string | [string, string]", description: "ISO dates." },
  {
    name: "min / max / unavailable",
    type: "string / string / DateMatchers",
    description: "The same limits as Calendar."
  },
  { name: "disabled", type: "boolean", default: "false", description: "Nothing can be typed or picked." },
  { name: "end", type: "boolean", description: "On DatePickerInput: the range's end input." },
  {
    name: "presets",
    type: "ReactNode",
    description: "On DatePickerContent: a column of DatePickerPreset beside the calendar."
  }
] as const

export default function DatePickerPage() {
  return (
    <>
      <Section title="Single">
        <Preview height="lg" example={single} />
      </Section>

      <Section title="Range with presets">
        <Preview height="lg" example={rangeWithPresets} />
      </Section>

      <Section title="Disabled">
        <Preview>
          <DatePicker disabled defaultValue={TODAY}>
            <DatePickerInput aria-label="Due on" placeholder="Due date" />
            <DatePickerTrigger />
            <DatePickerContent />
          </DatePicker>
        </Preview>
      </Section>

      <Section title="Guidance">
        <Note tone="do">Say what the date controls in the label: "Due on", not "Date".</Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
