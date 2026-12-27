/**
 * Connecting the extension in this browser: one button once it is installed, three steps before that.
 * @stability unstable
 * @since 0.1.0
 */
import { useAtomRefresh, useAtomSet } from "@effect/atom-react/Hooks"
import { EXTENSION_SCOPES } from "@envoyos/tide-domain/Auth"
import type { Device } from "@envoyos/tide-domain/devices/Device"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { DownloadIcon, PuzzleIcon } from "@envoyos/tide-ui/icons"
import { CopyField } from "@envoyos/tide-ui/tide/settings/copy-field"
import { SettingsRow } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import * as DateTime from "effect/DateTime"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import { type ReactNode, useCallback, useState } from "react"

import { useNow } from "../../../hooks/useNow.ts"
import { apiOrigin } from "../../../lib/api/origins.ts"
import { devicesAtom, pairingAtom } from "../atoms/settings.ts"
import { extensionDownload, extensionInstalledAtom, openConnectPage } from "../model/extension.ts"
import { extensionDeviceName } from "../model/pairing.ts"
import { agoWords } from "../model/words.ts"
import { Loaded } from "./Loaded.tsx"
import { PairExtensionDialog } from "./PairExtensionDialog.tsx"

const EXTENSION = <PuzzleIcon />
const EXTENSIONS_PAGE = "chrome://extensions"
const BUILD = "pnpm --filter @envoyos/tide-extension build"

interface Connection {
  readonly installed: boolean
  readonly devices: ReadonlyArray<Device>
}

const SAMPLE: Connection = { installed: true, devices: [] }

// Both answers at once, so the row never says "Not connected" while the devices load.
const connectionAtom = Atom.make((get) =>
  AsyncResult.all({ installed: get(extensionInstalledAtom), devices: get(devicesAtom) })
)

// This browser's extension, when one with its name still works: the last used of them.
const connectedAs = (devices: ReadonlyArray<Device>, name: string) =>
  devices.filter((device) =>
    device.revokedAt === null && !device.inactive && device.scopes.includes("ingest") && device.name === name
  ).toSorted((a, b) =>
    (b.lastUsedAt === null ? 0 : DateTime.toEpochMillis(b.lastUsedAt)) -
    (a.lastUsedAt === null ? 0 : DateTime.toEpochMillis(a.lastUsedAt))
  )[0]

/**
 * Shows whether the extension is in this browser and connected. Connect makes a one-time code and hands it, with this
 * server's address, to the extension's own page, which connects on the person's press there. A blocked tab falls back
 * to typing the code. Until the extension is installed, the steps to install it show, and coming back to this page
 * looks for it again.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function ExtensionConnection() {
  return <Loaded atom={connectionAtom} sample={SAMPLE} what="the extension">{renderConnection}</Loaded>
}

function renderConnection(connection: Connection) {
  return <BrowserConnection {...connection} />
}

function BrowserConnection({ installed: present, devices }: Connection) {
  const look = useAtomRefresh(extensionInstalledAtom)
  const makePairing = useAtomSet(pairingAtom, { mode: "promiseExit" })
  const now = useNow(60_000)
  const format = useFormat()
  const [connecting, setConnecting] = useState(false)
  const [typing, setTyping] = useState(false)

  const name = extensionDeviceName(navigator.userAgent)
  const device = connectedAs(devices, name)

  const connect = useCallback(() => {
    setConnecting(true)

    return makePairing({ payload: { name, scopes: EXTENSION_SCOPES } }).then((exit) => {
      setConnecting(false)
      if (Exit.isFailure(exit)) toast.error({ title: "Couldn't connect", description: "Try again in a moment." })
      else if (!openConnectPage(apiOrigin, exit.value.code)) setTyping(true)
    })
  }, [makePairing, name])
  const typeCode = useCallback(() => setTyping(true), [])

  const connected = present && device !== undefined
  const used = device?.lastUsedAt == null
    ? "Connected, nothing sent yet."
    : `Last sent ${agoWords(DateTime.toDateUtc(device.lastUsedAt), new Date(now), format)}.`

  return (
    <>
      <SettingsRow
        icon={EXTENSION}
        title={
          <>
            This browser
            {connected ?
              <Badge tone="live" size="sm">Connected</Badge> :
              present ?
              <Badge tone="neutral" size="sm">Not connected</Badge> :
              <Badge tone="neutral" size="sm">Not installed</Badge>}
          </>
        }
        description={connected ? used : present ? "Connect it, then browse X as usual." : "Install it in three steps."}
      >
        {present ?
          (
            <Button size="sm" variant={connected ? "outline" : "primary"} loading={connecting} onClick={connect}>
              {connected ? "Connect again" : "Connect"}
            </Button>
          ) :
          <Button size="sm" variant="outline" onClick={look}>Check again</Button>}
      </SettingsRow>
      {present ? null : <InstallSteps />}
      <Button size="sm" variant="ghost" className="-ms-3 mt-1" onClick={typeCode}>Use a code instead</Button>
      <PairExtensionDialog open={typing} onOpenChange={setTyping} />
    </>
  )
}

function Step({ n, title, children }: { readonly n: number; readonly title: string; readonly children?: ReactNode }) {
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <span
        aria-hidden="true"
        className="grid size-6 shrink-0 place-items-center rounded-full bg-bg-3 text-[12px] font-semibold text-fg tabular"
      >
        {n}
      </span>
      <span className="min-w-0 flex-1 text-sm leading-5 text-fg">{title}</span>
      {children}
    </li>
  )
}

function InstallSteps() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 pb-2">
      <ol className="grid grid-cols-[minmax(0,1fr)]">
        <Step n={1} title="Download the extension and unzip it.">
          <a href={extensionDownload} className={buttonVariants({ size: "sm", variant: "secondary" })}>
            <DownloadIcon aria-hidden="true" />
            Download
          </a>
        </Step>
        <Step n={2} title="Open this page, turn on Developer mode, choose Load unpacked and pick the folder.">
          <CopyField value={EXTENSIONS_PAGE} label="the address" className="h-9 w-52 max-sm:w-full" />
        </Step>
        <Step n={3} title="Come back here and press Connect." />
      </ol>
      <Collapsible>
        <CollapsibleTrigger className="self-start text-sm">Build it yourself</CollapsibleTrigger>
        <CollapsiblePanel className="grid gap-2 pt-2 text-sm text-fg-muted">
          <p>Run this in the Tide repository, then load extension/dist.</p>
          <CopyField value={BUILD} label="the build command" />
        </CollapsiblePanel>
      </Collapsible>
    </div>
  )
}
