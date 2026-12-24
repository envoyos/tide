/**
 * The Home page.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { scopedAccountsAtom } from "../../atoms/accounts.ts"
import { settingsAtom } from "../../atoms/settings.ts"
import { HomeScreen } from "../../features/home/screens/HomeScreen.tsx"
import { preload } from "../../lib/atomRegistry.ts"
import { pageTitle } from "../../lib/documentHead.ts"

/**
 * Shows Home after loading the scoped accounts and settings.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/home")({
  head: () => ({ meta: [{ title: pageTitle("Home") }] }),
  loader: () => preload([scopedAccountsAtom, settingsAtom]),
  component: HomeScreen
})
