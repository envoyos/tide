/**
 * The Settings Appearance page.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { settingsAtom } from "../../../atoms/settings.ts"
import { GeneralScreen } from "../../../features/settings/screens/GeneralScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Loads the settings before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/general")({
  head: () => ({ meta: [{ title: pageTitle("Appearance") }] }),
  loader: ({ context }) => preload(context, [settingsAtom]),
  component: GeneralScreen
})
