/**
 * The Settings Devices page: paired devices.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { devicesAtom } from "../../../features/settings/atoms/settings.ts"
import { DevicesScreen } from "../../../features/settings/screens/DevicesScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Loads the paired devices before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/devices")({
  head: () => ({ meta: [{ title: pageTitle("Devices") }] }),
  loader: ({ context }) => preload(context, [devicesAtom]),
  component: DevicesScreen
})
