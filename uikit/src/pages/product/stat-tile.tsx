import { useState } from "react"

import { StatTile } from "@envoyos/tide-ui/tide/growth/stat-tile"

import { ChoiceBar } from "../../docs/choice-bar.tsx"
import { Note, Preview, Section } from "../../docs/kit.tsx"
import { DemoBar } from "../../docs/states.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Stat tile",
  group: "Results",
  order: 0,
  lead: "One figure of a range: its value, its change against the range before, and a sparkline of the range.",
  uses: ["@tanstack/charts", "torph"]
}

type Totals = "all" | "partial"

const TOTALS = [["all", "All posts read"], ["partial", "Partial totals"]] as const

const RISE = [12, 14, 13, 18, 17, 21, 24, 23, 27, 31, 30, 34]
const DIP = [40, 38, 41, 36, 33, 35, 30, 28, 29, 26, 27, 24]
const NONE: ReadonlyArray<number> = []

function Tiles() {
  const [totals, setTotals] = useState<Totals>("all")
  return (
    <div className="flex w-full max-w-[880px] flex-col gap-3">
      <DemoBar>
        <ChoiceBar label="Example totals" options={TOTALS} value={totals} onChange={setTotals} />
      </DemoBar>
      {totals === "partial" ?
        <p className="text-sm text-fg-muted">Showing up to 100 recent posts per account. Totals may be partial.</p> :
        null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Impressions" value={182_400} change={-0.12} points={DIP} against="the 30 days before" />
        <StatTile label="Engagements" value={4_812} change={0.064} points={RISE} against="the 30 days before" />
        <StatTile label="Posts published" value={18} change={0} points={RISE} against="the 30 days before" />
        <StatTile label="Profile visits" value={0} change={null} points={NONE} against="the 30 days before" />
      </div>
    </div>
  )
}

export default function StatTilePage() {
  return (
    <Section
      title="A row of tiles"
      lead="Growth's header: four across on a wide screen, two on a phone. Flat, a raised surface with no border."
    >
      <Preview height="md">
        <Tiles />
      </Preview>
      <Note>
        A change is never told by color alone: an arrow and a sign go with it. With nothing to compare (no posts in the
        range before, or not all of it read) the change is left out rather than guessed. When Growth reads only the
        latest 100 posts per account, a line above the tiles says the totals may be partial.
      </Note>
    </Section>
  )
}
