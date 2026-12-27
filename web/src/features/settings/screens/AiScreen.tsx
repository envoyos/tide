/**
 * Settings, AI: the models, the budget, each job's switch and spend by day.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh } from "@effect/atom-react/Hooks"
import { ModelsStatus, type SpendRow } from "@envoyos/tide-domain/api/ModelsApi"
import { ModelJob } from "@envoyos/tide-domain/models/Jobs"
import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import { KeyRoundIcon, SparklesIcon } from "@envoyos/tide-ui/icons"
import { Switch } from "@envoyos/tide-ui/switch"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import { useCallback, useEffect } from "react"

import { modelsStatusAtom } from "../../../atoms/models.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { appName, profilesUrl, providersUrl, setupUrl } from "../../../lib/api/origins.ts"
import { modelsSpendAtom } from "../atoms/settings.ts"
import { AiBudget } from "../components/AiBudget.tsx"
import { AiJobs } from "../components/AiJobs.tsx"
import { Loaded } from "../components/Loaded.tsx"
import { SpendByDay } from "../components/SpendByDay.tsx"
import { useSettingsChange } from "../hooks/useSettingsChange.ts"
import { SAMPLE_SETTINGS } from "../model/sampleSettings.ts"

const SPARKLES = <SparklesIcon />
const KEY = <KeyRoundIcon />

const SAMPLE_STATUS = new ModelsStatus({
  on: true,
  drafting: true,
  classification: true,
  paused: false,
  draftModel: "claude-sonnet-5-5",
  smallModel: "claude-haiku-5-5",
  day: { spentMicros: 0, capMicros: 8_000_000, paused: false },
  month: { spentMicros: 0, capMicros: 150_000_000, paused: false },
  jobs: ModelJob.literals.map((job) => ({ job, on: true, check: { _tag: "Ok" } as const }))
})

const NO_ROWS: ReadonlyArray<SpendRow> = []
const renderSpend = (rows: ReadonlyArray<SpendRow>) => <SpendByDay rows={rows} />

/**
 * Shows the models' status, the owner's AI settings and 30 days of spend. Both reads refresh when the window regains
 * focus.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function AiScreen() {
  const refreshStatus = useAtomRefresh(modelsStatusAtom)
  const refreshSpend = useAtomRefresh(modelsSpendAtom)

  useEffect(() => {
    const refresh = () => {
      refreshStatus()
      refreshSpend()
    }

    window.addEventListener("focus", refresh)
    return () => window.removeEventListener("focus", refresh)
  }, [refreshStatus, refreshSpend])

  const renderStatus = useCallback(
    (status: ModelsStatus) => (
      <Loaded atom={settingsAtom} sample={SAMPLE_SETTINGS} what="your AI preferences">
        {(saved) => <AiSettings status={status} saved={saved} />}
      </Loaded>
    ),
    []
  )

  return (
    <>
      <Loaded atom={modelsStatusAtom} sample={SAMPLE_STATUS} what="the models' status">{renderStatus}</Loaded>
      <SettingsSection title="Spend by day" description="Last 30 days, UTC.">
        <Loaded atom={modelsSpendAtom} sample={NO_ROWS} what="what the models spent">
          {renderSpend}
        </Loaded>
      </SettingsSection>
    </>
  )
}

function AiSettings({ status, saved }: { readonly status: ModelsStatus; readonly saved: Settings }) {
  const { settings, change } = useSettingsChange(saved)

  const setOn = useCallback((on: boolean) =>
    change({ models: { ...settings.models, on } }).then((saved) => {
      if (saved) toast.success({ title: appName + (on ? " AI is on" : " AI is off") })
    }), [change, settings.models])

  const available = !status.paused && (status.drafting || status.classification)

  // One box for the skeleton to measure, spaced as the frame spaces its sections.
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <SettingsSection title="Models">
        {!status.drafting && !status.classification && !status.paused && (
          <div className="mb-2 rounded-2xl bg-field px-4 py-3 text-sm leading-5">
            <p className="font-semibold">Set up AI in Console</p>
            <p className="mt-1 text-fg-muted">
              Check that {appName}{" "}
              has Intelligence access. Connect a provider, create a profile, then assign it to a role below. Both roles
              need structured output and permission to use confidential inputs.
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-medium text-accent-700 dark:text-accent">
              <a className="rounded-sm focus-ring hover:underline" href={providersUrl} target="_blank" rel="noreferrer">
                Providers ↗
              </a>
              <a className="rounded-sm focus-ring hover:underline" href={profilesUrl} target="_blank" rel="noreferrer">
                Model profiles ↗
              </a>
            </div>
          </div>
        )}
        <SettingsRow
          icon={SPARKLES}
          title="Enable AI"
          description={status.paused ? "AI is paused for this installation or application." : available
            ? "Use assigned models for the jobs you choose below."
            : "You can capture posts and edit drafts without AI."}
        >
          <Switch
            aria-label="Enable AI"
            checked={available && settings.models.on}
            disabled={!available}
            onCheckedChange={setOn}
          />
        </SettingsRow>
        <ModelRole title="Drafting" model={status.drafting ? status.draftModel : null} />
        <ModelRole title="Classification" model={status.classification ? status.smallModel : null} />
      </SettingsSection>
      <AiBudget status={status} />
      <AiJobs status={status} settings={settings} onChange={change} />
    </div>
  )
}

function ModelRole({ title, model }: { readonly title: string; readonly model: string | null }) {
  return (
    <SettingsRow
      icon={KEY}
      title={title}
      description={model ?? (title === "Drafting"
        ? "For Ask and writing. Choose a profile with text, vision, tools and streaming."
        : "For tagging, summaries and other background jobs.")}
    >
      <a
        aria-label={model ? `Manage ${title}` : `Set up ${title}`}
        className="shrink-0 rounded-sm text-sm font-medium focus-ring hover:underline"
        href={setupUrl}
        target="_blank"
        rel="noreferrer"
      >
        {model ? "Manage" : "Set up"} ↗
      </a>
    </SettingsRow>
  )
}
