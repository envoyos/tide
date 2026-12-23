import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import limits from "../../examples/calendar/Limits.tsx?example"
import range from "../../examples/calendar/Range.tsx?example"
import single from "../../examples/calendar/Single.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Calendar",
  group: "Forms",
  order: 20,
  lead: "Pick a day or a range.",
  uses: ["@ui-sdk/react/calendar", "motion", "web-haptics"]
}

const PROPS = [
  {
    name: "mode",
    type: "\"single\" | \"multiple\" | \"range\"",
    default: "\"single\"",
    description: "How days are picked."
  },
  {
    name: "value / defaultValue",
    type: "string | string[] | [string, string]",
    description: "ISO dates."
  },
  {
    name: "min / max",
    type: "string",
    description: "The first and last ISO dates that can be picked."
  },
  {
    name: "unavailable",
    type: "DateMatchers",
    description: "Days that stay focusable but can't be picked: dates, ranges, weekdays."
  },
  {
    name: "month / defaultMonth",
    type: "string",
    description: "The ISO month on screen. Starts at the selected date's month, else today's."
  },
  { name: "onMonthChange", type: "(month, details) => void", description: "Runs when the month pages." },
  {
    name: "weekStartsOn",
    type: "number",
    default: "Locale's",
    description: "0 for Sunday, 1 for Monday."
  },
  {
    name: "locale",
    type: "string",
    default: "Page's lang",
    description: "The language of month and weekday names. Falls back to the browser's."
  },
  { name: "disabled", type: "boolean", default: "false", description: "Nothing can be picked or focused." },
  {
    name: "bare",
    type: "boolean",
    default: "false",
    description: "Drop the card, for use inside a popup."
  }
] as const

export default function CalendarPage() {
  return (
    <>
      <Section title="Single">
        <Preview height="xl" example={single} />
      </Section>

      <Section title="Range">
        <Preview height="xl" example={range} />
      </Section>

      <Section title="Limits">
        <Preview height="xl" example={limits} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
