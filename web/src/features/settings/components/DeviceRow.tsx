/**
 * One row in the device list, with its rename and revoke dialogs.
 * @stability unstable
 * @since 0.0.1
 */
import type { Device } from "@envoyos/tide-domain/devices/Device"
import { Badge } from "@envoyos/tide-ui/badge"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { BotIcon, KeyRoundIcon, PuzzleIcon, Trash2Icon } from "@envoyos/tide-ui/icons"
import { SettingsRow } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import * as DateTime from "effect/DateTime"
import * as Exit from "effect/Exit"
import { useCallback, useState } from "react"

import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import { renameDeviceAtom, revokeDeviceAtom } from "../atoms/settings.ts"
import { agoWords, scopeWords } from "../model/words.ts"
import { ConfirmDialog } from "./ConfirmDialog.tsx"
import { needsVerification, VerifyAccess } from "./DeviceAccess.tsx"
import { RenameDialog } from "./RenameDialog.tsx"
import { RowMenu } from "./RowMenu.tsx"

const TRASH = <Trash2Icon />
const EXTENSION = <PuzzleIcon />
const AGENT = <BotIcon />
const TOKEN = <KeyRoundIcon />

/**
 * One device token: what it may do and when it was last used, renamed or revoked from its menu.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function DeviceRow({ device, now }: { readonly device: Device; readonly now: number }) {
  const format = useFormat()
  const rename = useIsolatedWrite(renameDeviceAtom)
  const revoke = useIsolatedWrite(revokeDeviceAtom)
  const [renaming, setRenaming] = useState(false)
  const [revoking, setRevoking] = useState(false)
  const openRename = useCallback(() => setRenaming(true), [])
  const openRevoke = useCallback(() => setRevoking(true), [])

  const save = useCallback((name: string) =>
    rename({ id: device.id, name }).then((exit) => {
      if (Exit.isSuccess(exit)) return true

      toast.error({ title: "The name wasn't saved", description: "Try again in a moment." })
      return false
    }), [device.id, rename])

  const confirmRevoke = useCallback(() =>
    revoke(device.id).then((exit) => {
      if (Exit.isSuccess(exit)) {
        toast.success({ title: `${device.name} is revoked`, description: "Its token stops working now." })
      } else if (needsVerification(exit.cause)) {
        toast.error({ title: "Verification required", description: <VerifyAccess /> })
      } else toast.error({ title: `${device.name} still works`, description: "Try again in a moment." })
    }), [device.id, device.name, revoke])

  const lastUsed = device.lastUsedAt === null ?
    "never used" :
    `used ${agoWords(DateTime.toDateUtc(device.lastUsedAt), new Date(now), format)}`

  const expiration = device.expiresAt
    ? " Expires " + format.date(DateTime.toEpochMillis(device.expiresAt), { year: "always" }) + "."
    : ""

  return (
    <SettingsRow
      icon={device.scopes.includes("ingest") ? EXTENSION : device.scopes.includes("write") ? AGENT : TOKEN}
      title={
        <>
          <span className="truncate">{device.name}</span>
          {device.lastUsedAt === null ? <Badge tone="neutral" size="sm">New</Badge> : null}
        </>
      }
      description={`${scopeWords(device.scopes)}, ${lastUsed}.${expiration}`}
    >
      <RowMenu name={device.name} remove="Revoke" onRename={openRename} onRemove={openRevoke} />
      <RenameDialog
        open={renaming}
        onOpenChange={setRenaming}
        title="Rename the device"
        label="Name"
        name={device.name}
        max={50}
        onSave={save}
      />
      <ConfirmDialog
        open={revoking}
        onOpenChange={setRevoking}
        icon={TRASH}
        title={`Revoke ${device.name}?`}
        description={device.scopes.includes("ingest") ?
          "Its token stops working at once. To connect the extension again, pair it with a new code." :
          "Its token stops working at once. The agent using it needs a new one."}
        action="Revoke"
        onConfirm={confirmRevoke}
      />
    </SettingsRow>
  )
}
