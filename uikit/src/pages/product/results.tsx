import { useState } from "react"

import { WeekHeatmap, type WeekSlot } from "@envoyos/tide-ui/tide/charts/week-heatmap"

import { ChoiceBar } from "../../docs/choice-bar.tsx"
import { Preview, Section } from "../../docs/kit.tsx"
import { DemoBar } from "../../docs/states.tsx"
import byTag from "../../examples/results/ByTag.tsx?example"
import chartFrame from "../../examples/results/ChartFrame.tsx?example"
import draftDiff from "../../examples/results/DraftDiff.tsx?example"
import goalProgress from "../../examples/results/GoalProgress.tsx?example"
import liftBars from "../../examples/results/LiftBars.tsx?example"
import rankedBars from "../../examples/results/RankedBars.tsx?example"
import timeChart from "../../examples/results/TimeChart.tsx?example"
import weekHeatmap from "../../examples/results/WeekHeatmap.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Results charts",
  group: "Results",
  order: 1,
  lead:
    "How an account's posts did: a count over time with ranges, groups against the median, the week's busy hours, ranked shares, a goal, and a draft beside what went out.",
  uses: ["@tanstack/charts", "torph", "@ui-sdk/react"]
}

const SLOTS: ReadonlyArray<WeekSlot> = Array.from({ length: 168 }, (_, index) => {
  const weekday = Math.floor(index / 24)
  const hour = index % 24
  const peak = (at: number, width: number) => Math.exp(-((hour - at) ** 2) / (2 * width ** 2))
  const weekend = weekday === 0 || weekday === 6 ? 0.6 : 1
  return { weekday, hour, activity: (0.08 + peak(8, 1.4) * 0.7 + peak(13, 1.2) * 0.5 + peak(21, 1.8)) * weekend }
})
const BEST = [{ weekday: 2, hour: 21 }, { weekday: 4, hour: 21 }, { weekday: 1, hour: 8 }]

type Basis = "posts" | "audience" | "none"

const BASES = [["posts", "Own posts"], ["audience", "Followers only"], ["none", "Nothing yet"]] as const
const CAPTIONS: Readonly<Record<Basis, string>> = {
  posts: "From your posts and when your followers are active.",
  audience: "From when your followers are active: post 20 times to see your own.",
  none: "Best times show up as you post."
}
const NO_SLOTS: ReadonlyArray<WeekSlot> = []
// Followers alone: flatter than with the account's own posts weighed in.
const AUDIENCE_SLOTS = SLOTS.map((slot) => ({ ...slot, activity: slot.activity ** 0.6 }))

function BasesDemo() {
  const [basis, setBasis] = useState<Basis>("posts")
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-3">
      <DemoBar>
        <ChoiceBar label="Example basis" options={BASES} value={basis} onChange={setBasis} />
      </DemoBar>
      <div className="flex flex-col gap-3 rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
        {basis === "none" ?
          <p className="text-[14px] leading-5 text-fg-muted">{CAPTIONS.none}</p> :
          (
            <>
              <WeekHeatmap
                slots={basis === "posts" ? SLOTS : AUDIENCE_SLOTS}
                best={basis === "posts" ? BEST : NO_SLOTS}
                label="Example best times by hour"
              />
              <p className="text-[13px] leading-[18px] text-fg-muted">{CAPTIONS[basis]}</p>
            </>
          )}
      </div>
    </div>
  )
}

export default function ResultsChartsPage() {
  return (
    <>
      <Section
        title="Time chart"
        lead="The count now (digits roll), the change over the range with an arrow and a sign, and quiet range toggles. Hover, or use ← → on the focused chart, to read any point. Ringed points are posts. Points with an `at` sit by time, not evenly."
      >
        <Preview example={timeChart} height="xl" />
        <Preview example={chartFrame} />
      </Section>

      <Section
        title="Lift bars"
        lead="Groups against the median on a log scale (double and half read the same length): the accent above, gray below, the difference in words."
      >
        <Preview example={liftBars} />
      </Section>

      <Section
        title="By tag"
        lead="What works by tag: one block per dimension, groups against the median best first, and groups with fewer than three posts grayed out as too few, with their count."
      >
        <Preview example={byTag} />
      </Section>

      <Section
        title="Best times and their basis"
        lead="Growth's heatmap says what it was made from: the account's own posts weighted by its followers' hours, its followers alone until it has posted 20 times, or nothing yet."
      >
        <Preview height="lg">
          <BasesDemo />
        </Preview>
      </Section>

      <Section
        title="Week heatmap"
        lead="An audience's hours across the week in five steps of one hue, with the best times numbered. It is one tab stop. Arrow keys move, and the line under it reads the hour."
      >
        <Preview example={weekHeatmap} height="lg" />
      </Section>

      <Section title="Ranked bars" lead="Shares of one kind of thing, largest first, one color, the value at the end.">
        <Preview example={rankedBars} />
      </Section>

      <Section
        title="Goal progress"
        lead="Where the account is against its target, the pace needed, and on track or behind in words."
      >
        <Preview example={goalProgress} />
      </Section>

      <Section
        title="Draft diff"
        lead="The draft beside what went out: cut words struck through, added words underlined."
      >
        <Preview example={draftDiff} />
      </Section>
    </>
  )
}
