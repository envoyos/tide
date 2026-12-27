/**
 * Settings, Devices: paired extensions and agent tokens.
 * @stability unstable
 * @since 0.0.1
 */
import { Device } from "@envoyos/tide-domain/devices/Device"
import { DeviceId, UserId } from "@envoyos/tide-domain/Ids"
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { PlusIcon, PuzzleIcon } from "@envoyos/tide-ui/icons"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { Link } from "@tanstack/react-router"
import * as DateTime from "effect/DateTime"
import { useCallback, useMemo, useState } from "react"

import { useNow } from "../../../hooks/useNow.ts"
import { devicesAtom } from "../atoms/settings.ts"
import { DeviceRow } from "../components/DeviceRow.tsx"
import { Loaded } from "../components/Loaded.tsx"
import { NewDeviceDialog } from "../components/NewDeviceDialog.tsx"

// The shape the skeleton is measured from while the devices load.
const SAMPLE: ReadonlyArray<Device> = [1, 2].map((n) =>
  new Device({
    id: DeviceId.make(`device_01jf8zq3m27ab8c4d5e6f7g8h${n}`),
    userId: UserId.make("user_01jf8zq3m27ab8c4d5e6f7g8h1"),
    name: "A device's name",
    scopes: ["read", "write"],
    createdAt: DateTime.makeUnsafe(0),
    lastUsedAt: DateTime.makeUnsafe(0),
    revokedAt: null
  })
)

/**
 * Device tokens: the extension in each browser, and each agent, made here with its token
 * shown once.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function DevicesScreen() {
  const [making, setMaking] = useState(false)
  const make = useCallback(() => setMaking(true), [])

  const action = useMemo(() => (
    <>
      <Button variant="outline" size="sm" onClick={make}>
        <PlusIcon aria-hidden="true" />
        New device
      </Button>
      <Link to="/settings/extension" className={buttonVariants({ size: "sm" })}>
        <PuzzleIcon aria-hidden="true" />
        Connect the extension
      </Link>
    </>
  ), [make])

  return (
    <>
      <SettingsSection
        title="Connected devices"
        action={action}
      >
        <Loaded atom={devicesAtom} sample={SAMPLE} what="your devices">{renderDevices}</Loaded>
      </SettingsSection>
      <NewDeviceDialog open={making} onOpenChange={setMaking} />
    </>
  )
}

function renderDevices(devices: ReadonlyArray<Device>) {
  return <DeviceRows all={devices} />
}

// Revoked devices are listed by the API for the record; Settings shows the ones that still work.
function DeviceRows({ all }: { readonly all: ReadonlyArray<Device> }) {
  const now = useNow(60_000)
  const devices = all.filter((device) => device.revokedAt === null && !device.inactive)

  if (devices.length === 0) {
    return (
      <p className="py-5 text-[14px] text-fg-muted">
        No connected devices.
      </p>
    )
  }

  return devices.map((device) => <DeviceRow key={device.id} device={device} now={now} />)
}
