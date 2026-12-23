import { useState } from "react"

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
  uses: ["date-fns"]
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
      <SettingsSection title="Recent cycles">
        <CycleRow cycle={CYCLES.running} timeZone={zone} />
        <CycleRow cycle={CYCLES.finished} timeZone={zone} />
        <CycleRow cycle={CYCLES.long} timeZone={zone} />
        <CycleRow cycle={CYCLES.abandoned} timeZone={zone} />
      </SettingsSection>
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
