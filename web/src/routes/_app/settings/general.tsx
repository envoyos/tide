/**
 * The Settings Appearance page.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { settingsAtom } from "../../../atoms/settings.ts"
import { GeneralScreen } from "../../../features/settings/screens/GeneralScreen.tsx"
import { preload } from "../../../lib/atomRegistry.ts"
import { pageTitle } from "../../../lib/documentHead.ts"

/**
 * Loads the settings before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/general")({
  head: () => ({ meta: [{ title: pageTitle("Appearance") }] }),
  loader: () => preload([settingsAtom]),
  component: GeneralScreen
})
