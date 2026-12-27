/**
 * Settings, Agent: recent cycles, the cycle schedule and how to connect T3 Code.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { McpConfig } from "@envoyos/tide-domain/api/McpApi"
import { Cycle } from "@envoyos/tide-domain/cycles/Cycle"
import { CycleId } from "@envoyos/tide-domain/Ids"
import { buttonVariants } from "@envoyos/tide-ui/button"
import type { Format } from "@envoyos/tide-ui/format"
import { parseClockValue } from "@envoyos/tide-ui/format"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { CalendarClockIcon, KeyRoundIcon, TimerIcon } from "@envoyos/tide-ui/icons"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { CycleRow } from "@envoyos/tide-ui/tide/agent/cycle-row"
import { CopyField } from "@envoyos/tide-ui/tide/settings/copy-field"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback } from "react"

import { cyclesAtom } from "../../../atoms/cycles.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { mcpUrl } from "../../../lib/api/origins.ts"
import { appName } from "../../../lib/session/identity.ts"
import { mcpConfigAtom } from "../atoms/settings.ts"
import { CycleSchedule } from "../components/CycleSchedule.tsx"
import { Loaded } from "../components/Loaded.tsx"

const KEY = <KeyRoundIcon />
const SKILLS = "npx skills add ."

const SAMPLE_CONFIG = new McpConfig({
  url: "https://mcp.example.com/mcp",
  config: { mcpServers: { workspace: { type: "http", url: "https://mcp.example.com/mcp" } } },
  scopes: { agent: ["read", "write"], readOnly: ["read"] }
})

const SAMPLE_CYCLES: ReadonlyArray<Cycle> = [1, 2, 3].map((n) =>
  new Cycle({
    id: CycleId.make(`cycle_01jf8zq3m27ab8c4d5e6f7g8h${n}`),
    trigger: "automation",
    client: "T3 Code",
    status: "finished",
    since: DateTime.makeUnsafe(0),
    startedAt: DateTime.makeUnsafe(0),
    finishedAt: DateTime.makeUnsafe(60_000),
    summary: "What the cycle did, in a sentence of about this length.",
    counts: null
  })
)

const TIMER = <TimerIcon />
const WEEKLY = <CalendarClockIcon />

const timesWords = (times: ReadonlyArray<string>, format: Format): string => {
  const words = times.map((time) => format.clock(parseClockValue(time) ?? 0))

  return words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
}

/**
 * The agent: its recent cycles with what each did, when cycles run and what happens when one is missed, and how to
 * connect it from T3 Code (the MCP config, the skills, the two automations and OAuth).
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function AgentScreen() {
  const settings = useAtomValue(settingsAtom)
  const format = useFormat()

  const renderCycles = useCallback(
    (cycles: ReadonlyArray<Cycle>) =>
      cycles.length === 0 ?
        (
          <p className="py-5 text-[14px] text-fg-muted">
            No cycles yet. Run /tide-cycle in T3 Code, or set up the automation below.
          </p>
        ) :
        cycles.map((cycle) => <CycleRow key={cycle.id} cycle={cycle} />),
    []
  )

  return (
    <>
      <SettingsSection title="Recent cycles">
        <Loaded atom={cyclesAtom} sample={SAMPLE_CYCLES} what="the agent's cycles">{renderCycles}</Loaded>
      </SettingsSection>
      <SettingsSection title="Schedule">
        {AsyncResult.isSuccess(settings) ? <CycleSchedule saved={settings.value} /> : null}
      </SettingsSection>
      <SettingsSection
        title="Connect T3 Code"
        description={`Add the workspace MCP server, then sign in and approve ${appName} access.`}
      >
        <McpAccess />
        <Loaded atom={mcpConfigAtom} sample={SAMPLE_CONFIG} what="the agent's config">{renderConfig}</Loaded>
        <div className="grid gap-2 py-3.5">
          <span className="text-[14px] leading-5 font-medium text-fg">
            If your client can’t load MCP skills, run this from the Tide repository root.
          </span>
          <CopyField value={SKILLS} label="the skills command" />
        </div>
        <SettingsRow
          icon={TIMER}
          title={AsyncResult.isSuccess(settings)
            ? timesWords(settings.value.agent.cycleTimes, format)
            : "At your cycle times"}
          description="Review activity and suggest replies."
        >
          <code className="rounded-[8px] bg-field px-2 py-1 font-mono text-[13px] text-fg">/tide-cycle</code>
        </SettingsRow>
        <SettingsRow
          icon={WEEKLY}
          title={`Sunday ${format.clock(18 * 60)}`}
          description="Review the week and plan the next one."
        >
          <code className="rounded-[8px] bg-field px-2 py-1 font-mono text-[13px] text-fg">/tide-weekly</code>
        </SettingsRow>
      </SettingsSection>
    </>
  )
}

function McpAccess() {
  return (
    <SettingsRow
      icon={KEY}
      title="MCP access"
      stack
      description={`Choose ${appName} permissions in Console. Scheduled runs need a client that refreshes OAuth tokens.`}
    >
      <a
        href={mcpUrl}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
      >
        Open MCP settings
      </a>
    </SettingsRow>
  )
}

function renderConfig(config: McpConfig) {
  return (
    <div className="grid gap-2 py-3.5 shadow-[inset_0_-1px_0_var(--color-hairline)]">
      <span className="text-[14px] leading-5 font-medium text-fg">Server configuration</span>
      <CopyField value={JSON.stringify(config.config, null, 2)} label="the config" block />
    </div>
  )
}
