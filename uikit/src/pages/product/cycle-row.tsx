import { useState } from "react"

import { FormatProvider } from "@envoyos/tide-ui/format-provider"
import { CycleRow } from "@envoyos/tide-ui/tide/agent/cycle-row"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"

import { ChoiceBar } from "../../docs/choice-bar.tsx"
import { Note, Preview, Section } from "../../docs/kit.tsx"
import { CYCLES } from "../../docs/samples/tide.ts"
import { DemoBar } from "../../docs/states.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Cycle row",
  group: "Settings",
  order: 2,
  lead:
    "One of the agent's cycles: what started it, from which client, when it ran, how it ended, what it wrote and its summary.",
  uses: []
}

const ZONES = [
  ["Europe/London", "London"],
  ["Asia/Kolkata", "Kolkata"],
  ["America/New_York", "New York"]
] as const

type Zone = (typeof ZONES)[number][0]

function Cycles() {
  const [zone, setZone] = useState<Zone>("Europe/London")
  return (
    <div className="flex w-full max-w-[680px] flex-col gap-3">
      <DemoBar>
        <ChoiceBar label="Time zone" options={ZONES} value={zone} onChange={setZone} />
      </DemoBar>
      <FormatProvider settings={{ timeZone: zone, hourCycle: "h23" }}>
        <SettingsSection title="Recent cycles">
          <CycleRow cycle={CYCLES.running} />
          <CycleRow cycle={CYCLES.finished} />
          <CycleRow cycle={CYCLES.long} />
          <CycleRow cycle={CYCLES.abandoned} />
        </SettingsSection>
      </FormatProvider>
    </div>
  )
}

export default function CycleRowPage() {
  return (
    <Section title="States" lead="Running, finished, finished with a long summary, and left unfinished.">
      <Preview height="xl">
        <Cycles />
      </Preview>
      <Note>
        Times are in the owner's time zone. Switch it above. The summary keeps its line breaks and folds past three
        lines behind Show all. A cycle running for 3 hours is left unfinished by the next start.
      </Note>
    </Section>
  )
}
