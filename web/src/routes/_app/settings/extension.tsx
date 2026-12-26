/**
 * The Settings Extension page: capture health and the paired browsers.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { captureHealthAtom, devicesAtom } from "../../../features/settings/atoms/settings.ts"
import { ExtensionScreen } from "../../../features/settings/screens/ExtensionScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Loads the accounts, capture health and devices before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/extension")({
  head: () => ({ meta: [{ title: pageTitle("Extension") }] }),
  loader: ({ context }) => preload(context, [accountsAtom, captureHealthAtom, devicesAtom]),
  component: ExtensionScreen
})
