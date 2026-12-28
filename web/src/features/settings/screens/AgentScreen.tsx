/**
 * Settings, Agent: how to run a cycle, the schedule and what recent cycles did.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { McpConfig } from "@envoyos/tide-domain/api/McpApi"
import { Cycle } from "@envoyos/tide-domain/cycles/Cycle"
import { CycleId } from "@envoyos/tide-domain/Ids"
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { PlugIcon, TerminalIcon } from "@envoyos/tide-ui/icons"
import { CycleRow } from "@envoyos/tide-ui/tide/agent/cycle-row"
import { CopyField } from "@envoyos/tide-ui/tide/settings/copy-field"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { Link } from "@tanstack/react-router"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useState } from "react"

import { cyclesAtom } from "../../../atoms/cycles.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { mcpUrl } from "../../../lib/api/origins.ts"
import { appName } from "../../../lib/session/identity.ts"
import { mcpConfigAtom } from "../atoms/settings.ts"
import { CycleSchedule } from "../components/CycleSchedule.tsx"
import { Loaded } from "../components/Loaded.tsx"

const PLUG = <PlugIcon />
const TERMINAL = <TerminalIcon />
const LINK = "rounded-sm font-medium text-fg underline underline-offset-2 focus-ring"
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

// Recent cycles shown before "Show all".
const FEW = 5
const RUN_ANCHOR = "run"
const COMMAND = "/tide-cycle"

/**
 * The agent: how to run a cycle, when cycles run and what happens when one is missed, then what the last ones did.
 * Setting the MCP client up by hand waits behind a disclosure.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function AgentScreen() {
  const settings = useAtomValue(settingsAtom)

  return (
    <>
      <div id={RUN_ANCHOR} className="scroll-mt-6">
        <SettingsSection title="Run a cycle" description="Your agent reads what is new on X and suggests what to post.">
          <SettingsRow
            icon={PLUG}
            title="Connect T3 Code"
            description={`Once. Allow ${appName}'s changes, so it never stops to ask.`}
          >
            <a href={mcpUrl} className={buttonVariants({ variant: "outline", size: "sm" })}>Connect</a>
          </SettingsRow>
          <SettingsRow
            icon={TERMINAL}
            title="Send this in a new thread"
            description="Suggestions show up as it works."
            stack
          >
            <CopyField value={COMMAND} label="the command" className="h-9 w-44 max-sm:w-full" />
          </SettingsRow>
          <Collapsible className="pb-3">
            <CollapsibleTrigger className="text-sm">Set it up by hand</CollapsibleTrigger>
            <CollapsiblePanel className="grid gap-4 pt-3">
              <Loaded atom={mcpConfigAtom} sample={SAMPLE_CONFIG} what="the agent's config">{renderConfig}</Loaded>
              <Command value={SKILLS} label="the skills command">
                If your client can't load MCP skills, run this in the Tide repository
              </Command>
            </CollapsiblePanel>
          </Collapsible>
        </SettingsSection>
      </div>
      <SettingsSection title="Schedule" description="Set T3 Code's automations to the same times.">
        {AsyncResult.isSuccess(settings) ? <CycleSchedule saved={settings.value} /> : null}
      </SettingsSection>
      <SettingsSection title="Recent cycles">
        <Loaded atom={cyclesAtom} sample={SAMPLE_CYCLES} what="the agent's cycles">{renderCycles}</Loaded>
      </SettingsSection>
    </>
  )
}

function renderCycles(cycles: ReadonlyArray<Cycle>) {
  return <RecentCycles cycles={cycles} />
}

function RecentCycles({ cycles }: { readonly cycles: ReadonlyArray<Cycle> }) {
  const [all, setAll] = useState(false)
  const showAll = useCallback(() => setAll(true), [])

  if (cycles.length === 0) {
    return (
      <p className="py-3 text-sm leading-5 text-fg-muted">
        No cycles yet. <Link to="/settings/agent" hash={RUN_ANCHOR} className={LINK}>Run your first one</Link>
      </p>
    )
  }

  return (
    <>
      {(all ? cycles : cycles.slice(0, FEW)).map((cycle) => <CycleRow key={cycle.id} cycle={cycle} />)}
      {all || cycles.length <= FEW ?
        null :
        <Button size="sm" variant="ghost" className="-ms-3 mt-1" onClick={showAll}>Show all {cycles.length}</Button>}
    </>
  )
}

function Command({ value, label, block = false, children }: {
  readonly value: string
  readonly label: string
  readonly block?: boolean
  readonly children: string
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <span className="text-sm leading-5 text-fg-muted">{children}</span>
      <CopyField value={value} label={label} block={block} />
    </div>
  )
}

function renderConfig(config: McpConfig) {
  return (
    <Command value={JSON.stringify(config.config, null, 2)} label="the config" block>
      {"Add this to your client's MCP servers"}
    </Command>
  )
}
