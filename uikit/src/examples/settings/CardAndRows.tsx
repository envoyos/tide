import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { BotIcon, EllipsisIcon, PencilIcon, PlusIcon, PuzzleIcon, Trash2Icon } from "@envoyos/tide-ui/icons"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"

type State = "ready" | "loading" | "empty" | "error"

const STATES: ReadonlyArray<readonly [State, string]> = [
  ["ready", "Ready"],
  ["loading", "Loading"],
  ["empty", "Empty"],
  ["error", "Error"]
]

const AGENT = <BotIcon />
const EXTENSION = <PuzzleIcon />
const PENCIL = <PencilIcon />
const TRASH = <Trash2Icon />

const DEVICES = [
  { name: "Claude on the laptop", line: "Reads and writes, used 2 hours ago.", icon: AGENT, fresh: false },
  { name: "Chrome on macOS", line: "Reads, uploads captures and asks tide, never used.", icon: EXTENSION, fresh: true }
] as const

const newDevice = () => toast("New device opens")
const pairExtension = () => toast("Pair the extension opens")

const ACTION = (
  <>
    <Button variant="outline" size="sm" onClick={newDevice}>
      <PlusIcon aria-hidden="true" />
      New device
    </Button>
    <Button size="sm" onClick={pairExtension}>
      <PuzzleIcon aria-hidden="true" />
      Pair the extension
    </Button>
  </>
)

function DeviceMenu({ name }: { readonly name: string }) {
  const rename = useCallback(() => toast(`Rename ${name} opens`), [name])
  const revoke = useCallback(
    () => toast.success({ title: `${name} is revoked`, description: "Its token stops working now." }),
    [name]
  )
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="ghost" size="icon-sm" aria-label={`More for ${name}`} className="text-icon">
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[180px]">
        <DropdownMenuItem icon={PENCIL} onSelect={rename}>Rename</DropdownMenuItem>
        <DropdownMenuItem icon={TRASH} destructive onSelect={revoke}>Revoke</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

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
      <DeviceMenu name={device.name} />
    </SettingsRow>
  ))
}

const renderDevices = (devices: typeof DEVICES) => <DeviceRows devices={devices} />

export default function CardAndRows() {
  const [state, setState] = useState<State>("ready")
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
      <SettingsSection title="Connected devices" action={ACTION}>
        {state === "error" ?
          <LoadProblem onRetry={retry} className="my-3">Couldn't load your devices.</LoadProblem> :
          state === "empty" ?
          <p className="py-5 text-[14px] text-fg-muted">No connected devices.</p> :
          (
            <Skeleton data={state === "loading" ? undefined : DEVICES} sample={DEVICES} label="Loading devices">
              {renderDevices}
            </Skeleton>
          )}
      </SettingsSection>
    </div>
  )
}
