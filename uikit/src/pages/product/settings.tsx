import { useCallback, useMemo, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Switch } from "@envoyos/tide-ui/switch"
import { StackedColumns } from "@envoyos/tide-ui/tide/charts/stacked-columns"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { UsageBar, type UsagePart } from "@envoyos/tide-ui/tide/settings/usage-bar"
import { KeyRoundIcon, SparklesIcon } from "lucide-react"

import { Note, Preview, Section } from "../../docs/kit.tsx"
import { DemoBar } from "../../docs/states.tsx"
import cardAndRows from "../../examples/settings/CardAndRows.tsx?example"
import copyFields from "../../examples/settings/CopyFields.tsx?example"
import usage from "../../examples/settings/Usage.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Settings",
  group: "Settings",
  order: 1,
  lead:
    "A card per subject (its title and one line, an action level with the title) and a row per setting, with what it offers on the right.",
  uses: ["motion", "usehooks-ts", "skullet"]
}

const SPARKLES = <SparklesIcon />
const KEY = <KeyRoundIcon />
const USD = new Intl.NumberFormat("en", { style: "currency", currency: "USD" })
const dollars = (micros: number) => USD.format(micros / 1_000_000)
const SERIES = [
  { slot: 1, label: "For you" },
  { slot: 2, label: "Between cycles" },
  { slot: 3, label: "In the background" }
] as const
const DAYS = Array.from({ length: 30 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 10, 12 + index))
  const wobble = 0.6 + ((index * 37) % 10) / 12
  return {
    key: String(index),
    label: date.toUTCString().slice(0, 11),
    tick: date.toUTCString().slice(5, 11),
    parts: { 1: Math.round(420_000 * wobble), 2: index % 9 === 0 ? 320_000 : 18_000, 3: 6_000 }
  }
})
const JOBS = [
  { label: "Ask tide", words: "On", on: true, later: false, line: "Answers what you ask about a post." },
  { label: "Tags for your posts", words: "Paused until midnight UTC", on: true, later: false, line: "Nightly." },
  { label: "Reply windows", words: "Coming later", on: false, later: true, line: "Spots a fresh post to answer." }
] as const

/** A job's switch: it holds its own choice, and shows off while the server has no key. */
function JobSwitch({ job, keyed }: { readonly job: (typeof JOBS)[number]; readonly keyed: boolean }) {
  const [on, setOn] = useState<boolean>(job.on)
  return <Switch aria-label={job.label} checked={on && keyed} onCheckedChange={setOn} disabled={job.later || !keyed} />
}

function AiRows() {
  const [key, setKey] = useState(true)
  const [models, setModels] = useState(true)
  const flip = useCallback(() => setKey((was) => !was), [])
  const today = useMemo<ReadonlyArray<UsagePart>>(
    () => [{ key: "today", label: "Spent today", value: 6_560_000, colour: "var(--color-chart-1)" }],
    []
  )
  return (
    <div className="flex w-full max-w-[600px] flex-col gap-3">
      <DemoBar>
        <Button variant="ghost" size="xs" onClick={flip}>{key ? "Show without a key" : "Show with a key"}</Button>
      </DemoBar>
      <SettingsSection title="Models" description="Ask tide and the jobs below run on the server's models.">
        <SettingsRow icon={SPARKLES} title="tide's models" description="Sonnet writes; Haiku reads and sorts.">
          <Switch aria-label="tide's models" checked={models && key} onCheckedChange={setModels} disabled={!key} />
        </SettingsRow>
        {key ? null : (
          <SettingsRow
            icon={KEY}
            title="No Anthropic key on this server"
            description="Add ANTHROPIC_API_KEY to the server's .env.local."
          />
        )}
      </SettingsSection>
      <SettingsSection title="Budget" description="$6.56 of $8 today, $41 of $150 this month.">
        <UsageBar parts={today} limit={8_000_000} format={dollars} label="Spent today" className="py-3.5" />
      </SettingsSection>
      <SettingsSection title="Jobs" description="What the models do for you. Each one is capped by the budget above.">
        {JOBS.map((job) => (
          <SettingsRow
            key={job.label}
            title={
              <>
                {job.label}
                <span className="text-[13px] font-normal text-fg-muted">{job.words}</span>
              </>
            }
            description={job.line}
          >
            <JobSwitch job={job} keyed={key} />
          </SettingsRow>
        ))}
      </SettingsSection>
      <SettingsSection title="Spend by day" description="The last 30 days, by when each job stops. Days are in UTC.">
        <StackedColumns columns={DAYS} series={SERIES} label="Spend by day" format={dollars} className="py-4" />
      </SettingsSection>
    </div>
  )
}

export default function SettingsPage() {
  return (
    <>
      <Section
        title="Card and rows"
        lead="Settings, Devices: loading draws the rows' own shapes, an error says what didn't load with a retry, and empty says there is nothing yet."
      >
        <Preview example={cardAndRows} height="xl" />
        <Note>
          A small control, like a switch or a menu, stays beside the words on a phone. For a wide one, like a field or
          two buttons, pass `stack` and it drops under them.
        </Note>
      </Section>
      <Section
        title="Copy field"
        lead="A value to paste elsewhere: a token shown once, or a config kept as written. The icon turns to a check once copied."
      >
        <Preview example={copyFields} height="lg" />
      </Section>
      <Section
        title="AI rows"
        lead="Settings, AI: the models' switch (and what's missing without a key), the budget, a switch per job with its state in words, and spend by day."
      >
        <Preview height="xl">
          <AiRows />
        </Preview>
        <Note>
          A job a later phase builds shows switched off and disabled, "Coming later". The day's columns stack by when
          each job stops; the legend names them, and each column says its total on hover and to screen readers.
        </Note>
      </Section>
      <Section
        title="Usage bar"
        lead="A limit and what fills it, each part in its color with a legend. The share turns red past 90%."
      >
        <Preview example={usage} height="md" />
      </Section>
    </>
  )
}
