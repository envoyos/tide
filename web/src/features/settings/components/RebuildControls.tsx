/**
 * The controls that start a rebuild, its dry run or a restore of kept captures.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react/Hooks"
import type { Rebuild, RebuildSelection } from "@envoyos/tide-domain/capture/Rebuild"
import type { Device } from "@envoyos/tide-domain/devices/Device"
import { Conflict } from "@envoyos/tide-domain/Errors"
import type { RebuildId } from "@envoyos/tide-domain/Ids"
import { Button } from "@envoyos/tide-ui/button"
import { ArchiveRestoreIcon, RefreshCwIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import * as Cause from "effect/Cause"
import * as DateTime from "effect/DateTime"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useEffect, useMemo, useState } from "react"

import { appName } from "../../../lib/session/identity.ts"
import { devicesAtom, rebuildsAtom, startRebuildAtom, startRestoreAtom } from "../atoms/settings.ts"
import { reportWords } from "../model/captures.ts"
import { ConfirmDialog } from "./ConfirmDialog.tsx"

const REBUILD = <RefreshCwIcon />
const RESTORE = <ArchiveRestoreIcon />

/** Every kept capture: a rebuild from Settings reads them all again. */
const ALL: RebuildSelection = { from: null, to: null, belowVersion: null, statuses: [] }

/** How often the list is read again while a run goes. */
const POLL_MS = 3_000

/**
 * Where the drift alert links to.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const REBUILD_ANCHOR = "rebuild"

const isRunning = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause)
  return error instanceof Conflict && error.reason === "rebuildRunning"
}

// The device a restore names for old batches that don't name theirs: the extension used last.
const extensionOf = (devices: ReadonlyArray<Device>) =>
  devices.filter((device) => device.revokedAt === null && device.scopes.includes("ingest")).sort((a, b) =>
    (b.lastUsedAt === null ? 0 : DateTime.toEpochMillis(b.lastUsedAt)) -
    (a.lastUsedAt === null ? 0 : DateTime.toEpochMillis(a.lastUsedAt))
  )[0]

/**
 * Starting a run over the kept captures: a rebuild, a dry run on a sample first whose findings show here before the
 * real one is confirmed, and a restore after a database reset. One runs at a time, so both wait while one goes, and
 * the list is read again until it ends.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function RebuildControls({ rebuilds }: { readonly rebuilds: ReadonlyArray<Rebuild> }) {
  const refresh = useAtomRefresh(rebuildsAtom)
  const startRebuild = useAtomSet(startRebuildAtom, { mode: "promiseExit" })
  const startRestore = useAtomSet(startRestoreAtom, { mode: "promiseExit" })
  const devices = useAtomValue(devicesAtom)
  const [dryRunId, setDryRunId] = useState<RebuildId | null>(null)
  const [asked, setAsked] = useState<"rebuild" | "restore" | null>(null)

  const running = rebuilds.some((rebuild) => rebuild.status === "running")
  const dryRun = rebuilds.find((rebuild) => rebuild.id === dryRunId)
  const extension = useMemo(
    () => AsyncResult.isSuccess(devices) ? extensionOf(devices.value) : undefined,
    [devices]
  )

  useEffect(() => {
    if (!running) return

    const timer = setInterval(refresh, POLL_MS)

    return () => clearInterval(timer)
  }, [refresh, running])

  const started = useCallback((exit: Exit.Exit<Rebuild, unknown>, what: string) => {
    refresh()
    if (Exit.isSuccess(exit)) return exit.value

    toast.error(
      isRunning(exit.cause) ?
        { title: `Couldn't start the ${what}`, description: "Another run is going. Try again once it ends." } :
        { title: `Couldn't start the ${what}`, description: "Try again in a moment." }
    )

    return null
  }, [refresh])

  const tryDryRun = useCallback(() =>
    startRebuild({ payload: { selection: ALL, dryRun: true } }).then((exit) => {
      const rebuild = started(exit, "dry run")
      if (rebuild !== null) setDryRunId(rebuild.id)
    }), [startRebuild, started])

  const rebuild = useCallback(() =>
    startRebuild({ payload: { selection: ALL, dryRun: false } }).then((exit) => {
      if (started(exit, "rebuild") !== null) setDryRunId(null)
      setAsked(null)
    }), [startRebuild, started])

  const restore = useCallback(() =>
    startRestore({ payload: { deviceId: extension?.id ?? null } }).then((exit) => {
      started(exit, "restore")
      setAsked(null)
    }), [extension, startRestore, started])

  const askRebuild = useCallback(() => setAsked("rebuild"), [])
  const askRestore = useCallback(() => setAsked("restore"), [])
  const closeDialog = useCallback((open: boolean) => {
    if (!open) setAsked(null)
  }, [])

  return (
    <div id={REBUILD_ANCHOR} className="scroll-mt-6">
      <div className="not-last:shadow-[inset_0_-1px_0_var(--color-hairline)]">
        <SettingsRow
          icon={REBUILD}
          title="Rebuild from captures"
          description={`Read every kept capture again with ${appName}'s current parser. A dry run on a sample shows what would change first.`}
          className="shadow-none!"
        >
          <Button variant="outline" size="sm" onClick={tryDryRun} disabled={running}>Try a dry run</Button>
        </SettingsRow>
        {dryRun === undefined || dryRun.status === "running" ?
          null :
          (
            <div className="mb-3.5 ms-12 grid gap-2.5 rounded-[10px] bg-bg-2 px-3 py-2.5 text-[13px] leading-[18px] text-fg-muted dark:bg-bg-3">
              <p role="status">
                {dryRun.report === null ? dryRun.error ?? "The dry run stopped." : reportWords(dryRun.report)}
              </p>
              {dryRun.report === null ? null : (
                <div>
                  <Button size="sm" onClick={askRebuild} disabled={running}>Rebuild all captures</Button>
                </div>
              )}
            </div>
          )}
      </div>
      <SettingsRow
        icon={RESTORE}
        title="Restore after reset"
        description={`Bring back the captures kept in storage after ${appName}'s database was reset, then read them again. Captures already here stay as they are.`}
      >
        <Button variant="outline" size="sm" onClick={askRestore} disabled={running}>Restore</Button>
      </SettingsRow>
      <ConfirmDialog
        open={asked === "rebuild"}
        onOpenChange={closeDialog}
        icon={REBUILD}
        title="Rebuild from every kept capture?"
        description={`${appName} reads each kept capture again and updates what it read from it. It runs in the background and can take a while.`}
        action="Rebuild"
        onConfirm={rebuild}
      />
      <ConfirmDialog
        open={asked === "restore"}
        onOpenChange={closeDialog}
        icon={RESTORE}
        title="Restore captures from storage?"
        description={`${appName} makes the captures that are missing here again from storage and reads them. ${
          extension === undefined ?
            "Batches from before 11 December don't name their device, so pair the extension first if you have any." :
            `Batches from before 11 December that don't name their device are marked as from ${extension.name}.`
        }`}
        action="Restore"
        onConfirm={restore}
      />
    </div>
  )
}
