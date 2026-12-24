/**
 * The Settings layout: the Settings frame over Home.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { HomeScreen } from "../../features/home/screens/HomeScreen.tsx"
import { SettingsFrame } from "../../features/settings/screens/SettingsFrame.tsx"
import { pageTitle } from "../../lib/documentHead.ts"

/**
 * Opens Settings as a frame over Home; each section is a child route.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings")({
  head: () => ({ meta: [{ title: pageTitle("Settings") }] }),
  component: SettingsRoute
})

function SettingsRoute() {
  return (
    <>
      <HomeScreen />
      <SettingsFrame />
    </>
  )
}
