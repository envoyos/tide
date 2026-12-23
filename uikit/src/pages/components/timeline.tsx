import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import activity from "../../examples/timeline/Activity.tsx?example"
import status from "../../examples/timeline/Status.tsx?example"
import tones from "../../examples/timeline/Tones.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Timeline",
  group: "Display",
  order: 11,
  lead: "A vertical feed of events.",
  uses: ["@ui-sdk/react/timeline"]
}

const PROPS = [
  {
    name: "orientation",
    type: "\"vertical\" | \"horizontal\"",
    default: "\"vertical\"",
    description: "Timeline: which way events run."
  },
  { name: "feed", type: "boolean", description: "Timeline: announce as a feed of articles." },
  {
    name: "status",
    type: "\"complete\" | \"current\" | \"upcoming\"",
    description: "TimelineItem: styles marker and connector."
  },
  {
    name: "tone",
    type: "\"neutral\" | \"valid\" | \"accent\" | \"warning\" | \"danger\" | \"dot\"",
    default: "\"neutral\"",
    description: "TimelineMarker: colour."
  },
  { name: "dateTime", type: "string", description: "TimelineTime: machine-readable date." }
] as const

export default function TimelinePage() {
  return (
    <>
      <Section title="Activity">
        <Preview height="xl" example={activity} />
      </Section>

      <Section title="Status">
        <Preview example={status} />
      </Section>

      <Section title="Tones">
        <Preview example={tones} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
