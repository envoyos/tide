/**
 * The per-job AI switches, grouped by when each job stops as spend nears the caps.
 * @stability unstable
 * @since 0.0.1
 */
import type { ModelsStatus } from "@envoyos/tide-domain/api/ModelsApi"
import { JOBS, type JobTier, type ModelJob } from "@envoyos/tide-domain/models/Jobs"
import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { Switch } from "@envoyos/tide-ui/switch"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import { useCallback, useMemo } from "react"

import type { SettingsChange } from "../hooks/useSettingsChange.ts"
import { jobGroups, type JobRow } from "../model/ai.ts"

const WHEN: Readonly<Record<JobTier, string>> = {
  3: "Stops only when the budget is spent.",
  2: "Stops at 85% of the day's budget.",
  1: "Stops at 60% of the day's budget."
}

// The switch says these itself.
const PLAIN: ReadonlySet<string> = new Set(["On", "Off"])

function Job({ row, models, onSwitch }: {
  readonly row: JobRow
  /** Whether the models as a whole are on. */
  readonly models: boolean
  readonly onSwitch: (job: ModelJob, on: boolean) => void
}) {
  const change = useCallback((on: boolean) => onSwitch(row.job, on), [onSwitch, row.job])

  return (
    <SettingsRow
      title={
        <>
          {row.label}
          {PLAIN.has(row.words) ?
            null :
            <span className="text-[13px] font-normal text-fg-muted">{row.words}</span>}
        </>
      }
      description={row.description}
    >
      <Switch aria-label={row.label} checked={row.on} disabled={!models} onCheckedChange={change} />
    </SettingsRow>
  )
}

/**
 * A switch per job, grouped by when each stops as spend nears the caps: what you ask for, what runs between cycles,
 * and what can wait. The groups start closed: every job is on by default. A paused job says until when.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AiJobs({ status, settings, onChange }: {
  readonly status: ModelsStatus
  readonly settings: Settings
  readonly onChange: (change: SettingsChange) => Promise<boolean>
}) {
  // The switches follow the settings as changed here; the words follow what the server said.
  const groups = useMemo(() =>
    jobGroups({
      jobs: status.jobs.map((each) => ({ ...each, on: !settings.models.off.includes(each.job) }))
    }), [settings.models.off, status.jobs])
  const models = !status.paused && settings.models.on

  const onSwitch = useCallback((job: ModelJob, on: boolean) => {
    const off = on ? settings.models.off.filter((each) => each !== job) : [...settings.models.off, job]

    return onChange({ models: { ...settings.models, off } }).then((saved) => {
      if (saved) toast.success({ title: on ? "Switched on" : "Switched off" })
    })
  }, [onChange, settings.models])

  return (
    <SettingsSection title="Jobs" description="What AI does here. Switch off what you don't need.">
      {groups.map((group) => (
        <Collapsible key={group.tier}>
          <CollapsibleTrigger className="py-2.5">
            <span className="font-semibold text-fg">{group.title}</span>
            <span className="text-sm font-normal text-fg-muted tabular">
              {group.jobs.filter((row) => row.on).length} of {group.jobs.length} on
            </span>
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <p className="text-sm leading-5 text-fg-muted">{WHEN[group.tier]}</p>
            {group.jobs.map((row) => (
              <Job
                key={row.job}
                row={row}
                models={models && (JOBS[row.job].role === "small" ? status.classification : status.drafting)}
                onSwitch={onSwitch}
              />
            ))}
          </CollapsiblePanel>
        </Collapsible>
      ))}
    </SettingsSection>
  )
}
