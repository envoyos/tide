import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { Switch } from "@envoyos/tide-ui/switch"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { BotIcon, EllipsisIcon, MoonIcon, PlusIcon, PuzzleIcon } from "lucide-react"

type State = "ready" | "loading" | "empty" | "error"

const STATES: ReadonlyArray<readonly [State, string]> = [
  ["ready", "Ready"],
  ["loading", "Loading"],
  ["empty", "Empty"],
  ["error", "Error"]
]

const AGENT = <BotIcon />
const EXTENSION = <PuzzleIcon />
const QUIET = <MoonIcon />
const NEW_DEVICE = (
  <Button variant="outline" size="sm">
    <PlusIcon aria-hidden="true" />
    New device
  </Button>
)
const MENU = (
  <Button variant="ghost" size="icon-sm" aria-label="More" className="text-icon">
    <EllipsisIcon aria-hidden="true" />
  </Button>
)
const DEVICES = [
  { name: "Claude on the laptop", line: "Reads and writes, used 2 hours ago.", icon: AGENT, fresh: false },
  { name: "Chrome on macOS", line: "Reads, uploads captures and asks tide, never used.", icon: EXTENSION, fresh: true }
] as const

function DeviceRows({ devices }: { readonly devices: typeof DEVICES }) {
  return devices.map((device) => (
    <SettingsRow
      key={device.name}
      icon={device.icon}
      title={
        <>
          <span className="truncate">{device.name}</span>
          {device.fresh ? <Badge tone="neutral" size="sm">New</Badge> : null}
        </>
      }
      description={device.line}
    >
      {MENU}
    </SettingsRow>
  ))
}

const renderDevices = (devices: typeof DEVICES) => <DeviceRows devices={devices} />

export default function CardAndRows() {
  const [state, setState] = useState<State>("ready")
  const [quiet, setQuiet] = useState(true)
  const change = useCallback((next: string | null) => {
    const picked = STATES.find(([value]) => value === next)
    if (picked !== undefined) setState(picked[0])
  }, [])
  const retry = useCallback(() => setState("ready"), [])
  return (
    <div className="flex w-full max-w-[680px] flex-col gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        {/* Scrolls sideways on a narrow phone instead of being cut off. */}
        <div className="-m-1 max-w-[calc(100%+8px)] shrink-0 overflow-x-auto overscroll-x-contain p-1">
          <SegmentedControl size="sm" value={state} onValueChange={change} aria-label="State">
            {STATES.map(([value, words]) => (
              <SegmentedControlItem key={value} value={value}>{words}</SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        <span className="ms-auto inline-flex h-6 items-center rounded-full bg-pill px-2.5 text-[12px] font-medium text-fg-muted">
          Example data
        </span>
      </div>
      <SettingsSection
        title="Devices"
        description="Tokens that let the extension and your agents reach tide."
        action={NEW_DEVICE}
      >
        {state === "error" ?
          <LoadProblem onRetry={retry} className="my-3">Couldn't load your devices.</LoadProblem> :
          state === "empty" ?
          (
            <p className="py-5 text-[14px] text-fg-muted">
              No devices yet. Make one for the extension, then one for each agent.
            </p>
          ) :
          (
            <Skeleton data={state === "loading" ? undefined : DEVICES} sample={DEVICES} label="Loading devices">
              {renderDevices}
            </Skeleton>
          )}
        <SettingsRow icon={QUIET} title="Quiet hours" description="Nothing arrives between these times.">
          <Switch aria-label="Quiet hours" checked={quiet} onCheckedChange={setQuiet} />
        </SettingsRow>
      </SettingsSection>
    </div>
  )
}
