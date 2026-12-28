/**
 * The popup's last row: pause and offline, and buttons to download, upload now, pair again and open settings or tide.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtom } from "@effect/atom-react/Hooks"
import { Button } from "@envoyos/tide-ui/button"
import { DownloadIcon, ExternalLinkIcon, Link2Icon, RefreshCwIcon, SettingsIcon } from "@envoyos/tide-ui/icons"
import { Label } from "@envoyos/tide-ui/label"
import { Switch } from "@envoyos/tide-ui/switch"
import { useCallback } from "react"
import type { Settings } from "../../platform/Settings.ts"
import { changeSettingsAtom, openAtom, repairingAtom, syncAtom } from "../atoms.ts"
import type { installation } from "../Installation.ts"
import { Problem } from "../Problem.tsx"

/**
 * What failed here is said above the row.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Footer({ settings, connected, identity }: {
  readonly settings: Settings
  /** Whether a device token was ever given: there is somewhere to upload to. */
  readonly connected: boolean
  /** The tide this browser is paired with, when it can be opened. */
  readonly identity: ReturnType<typeof installation>
}) {
  const [changed, change] = useAtom(changeSettingsAtom("popup"))
  const [synced, startSync] = useAtom(syncAtom)
  const [opened, open] = useAtom(openAtom)
  const [repairing, setRepairing] = useAtom(repairingAtom)

  const pause = useCallback((paused: boolean) => change({ paused }), [change])
  const goOffline = useCallback((offline: boolean) => change({ offline }), [change])
  const sync = useCallback(() => startSync(), [startSync])
  const repair = useCallback(() => setRepairing((now) => !now), [setRepairing])
  const openDownload = useCallback(() => open({ url: chrome.runtime.getURL("options.html#download") }), [open])
  const openSettings = useCallback(() => open("options"), [open])
  const openTide = useCallback(() => {
    if (identity) open({ url: identity.origin })
  }, [identity, open])

  return (
    <>
      <Problem title="That change wasn't saved" result={changed} />
      <Problem title="Nothing was uploaded" result={synced} />
      <Problem title="That page didn't open" result={opened} />
      <footer className="-mx-4 -mb-4 flex items-center justify-between gap-2 border-t border-border px-4 py-2.5">
        <div className="flex items-center gap-4">
          <Label className="text-[13px]">
            <Switch checked={settings.paused} onCheckedChange={pause} size="sm" />
            Pause
          </Label>
          <Label className="text-[13px]">
            <Switch checked={settings.offline} onCheckedChange={goOffline} size="sm" />
            Offline
          </Label>
        </div>
        <div className="flex items-center">
          <Button variant="ghost" size="icon-sm" aria-label="Download" onClick={openDownload}>
            <DownloadIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Upload now"
            disabled={synced.waiting || !connected || settings.offline}
            onClick={sync}
          >
            <RefreshCwIcon className={synced.waiting ? "motion-safe:animate-spin" : undefined} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Use a code"
            aria-pressed={repairing}
            onClick={repair}
          >
            <Link2Icon />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Settings" onClick={openSettings}>
            <SettingsIcon />
          </Button>
          {identity && connected && (
            <Button variant="ghost" size="icon-sm" aria-label={"Open " + identity.app} onClick={openTide}>
              <ExternalLinkIcon />
            </Button>
          )}
        </div>
      </footer>
    </>
  )
}
