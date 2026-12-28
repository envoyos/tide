/**
 * Settings → AI as the web app lays it out (`web/src/features/settings/screens/AiScreen.tsx`), built from the same kit
 * rows with fixed sample states: set up, not set up, paused in Console, and the day's budget spent.
 */
import { useCallback, useMemo, useState } from "react"

import { JOBS, type JobTier, type ModelJob } from "@envoyos/tide-domain/models/Jobs"
import { CalendarDaysIcon, KeyRoundIcon, SparklesIcon } from "@envoyos/tide-ui/icons"
import { Switch } from "@envoyos/tide-ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@envoyos/tide-ui/table"
import { StackedColumns } from "@envoyos/tide-ui/tide/charts/stacked-columns"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { UsageBar, type UsagePart } from "@envoyos/tide-ui/tide/settings/usage-bar"

import { ChoiceBar } from "./choice-bar.tsx"
import { DemoBar } from "./states.tsx"

type AiState = "ready" | "setup" | "paused" | "spent"

const OPTIONS = [
  ["ready", "Set up"],
  ["setup", "Not set up"],
  ["paused", "Paused"],
  ["spent", "Today's spent"]
] as const

const DAY_CAP = 8_000_000
const MONTH_CAP = 150_000_000
const SPENT: Readonly<Record<AiState, { readonly day: number; readonly month: number }>> = {
  ready: { day: 2_140_000, month: 41_000_000 },
  setup: { day: 0, month: 0 },
  paused: { day: 2_140_000, month: 41_000_000 },
  spent: { day: DAY_CAP, month: 52_000_000 }
}

const SPARKLES = <SparklesIcon />
const KEY = <KeyRoundIcon />
const MONTH = <CalendarDaysIcon />

const USD = new Intl.NumberFormat("en", { style: "currency", currency: "USD" })
const dollars = (micros: number) => (micros <= 0 ? "$0" : USD.format(micros / 1_000_000))
const capDollars = (micros: number) => `$${micros / 1_000_000}`

const TIERS: ReadonlyArray<{ readonly tier: JobTier; readonly title: string; readonly when: string }> = [
  { tier: 3, title: "For you", when: "What you ask for. Stops only when the budget is spent." },
  {
    tier: 2,
    title: "Between cycles",
    when: "Keeps things moving between your agent's cycles. Stops at 85% of the day's budget."
  },
  { tier: 1, title: "In the background", when: "Can wait. Stops at 60% of the day's budget." }
]
const GROUPS = TIERS.map((tier) => ({
  ...tier,
  jobs: (Object.keys(JOBS) as ReadonlyArray<ModelJob>).filter((job) => JOBS[job].tier === tier.tier)
}))

const SERIES = [
  { slot: 1, label: "Drafting" },
  { slot: 2, label: "Classification" },
  { slot: 3, label: "Other" }
] as const
const LABEL = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
const TICK = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" })
const DAYS = Array.from({ length: 30 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 10, 12 + index))
  const wobble = 0.6 + ((index * 37) % 10) / 12
  return {
    key: String(index),
    label: LABEL.format(date),
    tick: TICK.format(date),
    parts: { 1: Math.round(420_000 * wobble), 2: index % 9 === 0 ? 320_000 : 18_000, 3: 6_000 }
  }
})
const ROLES = [
  { role: "drafting", calls: 412, costMicros: 13_870_000 },
  { role: "classification", calls: 1_906, costMicros: 1_210_000 },
  { role: "other", calls: 64, costMicros: 180_000 }
] as const
const CALLS = new Intl.NumberFormat("en")

/** Console links in the app; here they stay on the page. */
function ConsoleLink({ children, label }: { readonly children: string; readonly label?: string }) {
  return (
    <a aria-label={label} className="shrink-0 rounded-sm text-sm font-medium focus-ring hover:underline" href="#">
      {children} ↗
    </a>
  )
}

function ModelRole({ title, model }: { readonly title: "Drafting" | "Classification"; readonly model: string | null }) {
  return (
    <SettingsRow
      icon={KEY}
      title={title}
      description={model ?? (title === "Drafting"
        ? "For Ask and writing. Choose a profile with text, vision, tools and streaming."
        : "For tagging, summaries and other background jobs.")}
    >
      <ConsoleLink label={`${model ? "Manage" : "Set up"} ${title}`}>{model ? "Manage" : "Set up"}</ConsoleLink>
    </SettingsRow>
  )
}

function Spent({ label, spent, cap, colour }: {
  readonly label: string
  readonly spent: number
  readonly cap: number
  readonly colour: string
}) {
  const parts = useMemo<ReadonlyArray<UsagePart>>(() => [{ key: label, label, value: spent, colour }], [
    colour,
    label,
    spent
  ])
  return <UsageBar parts={parts} limit={cap} format={dollars} label={label} className="py-3.5" />
}

/** A job's switch holds its own choice; it waits while AI is off or its role isn't set up. */
function Job({ job, models, words }: { readonly job: ModelJob; readonly models: boolean; readonly words: string }) {
  const [on, setOn] = useState(true)
  return (
    <SettingsRow
      title={
        <>
          {JOBS[job].label}
          <span className="text-[13px] font-normal text-fg-muted">{words}</span>
        </>
      }
      description={JOBS[job].description}
    >
      <Switch aria-label={JOBS[job].label} checked={on} disabled={!models} onCheckedChange={setOn} />
    </SettingsRow>
  )
}

export function AiSettingsDemo() {
  const [state, setState] = useState<AiState>("ready")
  const [enabled, setEnabled] = useState(true)
  const toggle = useCallback((on: boolean) => setEnabled(on), [])
  const roles = state !== "setup"
  const available = state !== "paused" && roles
  const spent = SPENT[state]
  const words = state === "spent" ? "Paused until midnight UTC" : "On"
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-5">
      <DemoBar>
        <ChoiceBar label="AI" options={OPTIONS} value={state} onChange={setState} />
      </DemoBar>
      <SettingsSection title="Models">
        {state === "setup" ?
          (
            <div className="mb-2 rounded-2xl bg-field px-4 py-3 text-sm leading-5">
              <p className="font-semibold">Set up AI in Console</p>
              <p className="mt-1 text-fg-muted">
                Check that tide has Intelligence access. Connect a provider, create a profile, then assign it to a role
                below. Both roles need structured output and permission to use confidential inputs.
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <ConsoleLink>Providers</ConsoleLink>
                <ConsoleLink>Model profiles</ConsoleLink>
              </div>
            </div>
          ) :
          null}
        <SettingsRow
          icon={SPARKLES}
          title="Enable AI"
          description={state === "paused" ?
            "AI is paused for this installation or application." :
            available ?
            "Use assigned models for the jobs you choose below." :
            "You can capture posts and edit drafts without AI."}
        >
          <Switch
            aria-label="Enable AI"
            checked={available && enabled}
            disabled={!available}
            onCheckedChange={toggle}
          />
        </SettingsRow>
        <ModelRole title="Drafting" model={roles ? "claude-sonnet-5-5" : null} />
        <ModelRole title="Classification" model={roles ? "claude-haiku-5-5" : null} />
      </SettingsSection>
      <SettingsSection
        title="Budget"
        description={`${dollars(spent.day)} of ${capDollars(DAY_CAP)} today, ${dollars(spent.month)} of ${
          capDollars(MONTH_CAP)
        } this month.`}
      >
        <Spent label="Spent today" spent={spent.day} cap={DAY_CAP} colour="var(--color-chart-1)" />
        <Spent label="Spent this month" spent={spent.month} cap={MONTH_CAP} colour="var(--color-chart-2)" />
        <SettingsRow
          icon={MONTH}
          title="Application limits"
          stack
          description="Daily limits reset at 00:00 UTC. Monthly limits reset on the first day of each month at 00:00 UTC."
        >
          <ConsoleLink>Manage budgets</ConsoleLink>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection title="Jobs">
        {GROUPS.map((group) => (
          <div key={group.tier} className="flex flex-col not-last:shadow-[inset_0_-1px_0_var(--color-hairline)]">
            <div className="grid gap-0.5 pt-4 pb-1">
              <h3 className="text-[13px] leading-[18px] font-semibold text-fg">{group.title}</h3>
              <p className="text-[13px] leading-[18px] text-fg-muted text-pretty">{group.when}</p>
            </div>
            {group.jobs.map((job) => <Job key={job} job={job} models={available && enabled} words={words} />)}
          </div>
        ))}
      </SettingsSection>
      <SettingsSection title="Spend by day" description="Last 30 days, UTC.">
        {state === "setup" ?
          <p className="py-5 text-[14px] text-fg-muted">Nothing spent in the last 30 days.</p> :
          (
            <div className="flex flex-col gap-5 py-4">
              <StackedColumns columns={DAYS} series={SERIES} label="Spend by day, the last 30 days" format={dollars} />
              <Table className="text-[14px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Role</TableHead>
                    <TableHead numeric>Calls</TableHead>
                    <TableHead numeric>Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ROLES.map((row) => (
                    <TableRow key={row.role}>
                      <TableCell>{row.role}</TableCell>
                      <TableCell numeric>{CALLS.format(row.calls)}</TableCell>
                      <TableCell numeric>{dollars(row.costMicros)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
      </SettingsSection>
    </div>
  )
}
