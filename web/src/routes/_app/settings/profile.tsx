/**
 * The Settings Profile page.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { currentUserAtom } from "../../../atoms/session.ts"
import { ProfileScreen } from "../../../features/settings/screens/ProfileScreen.tsx"
import { preload } from "../../../lib/atomRegistry.ts"
import { pageTitle } from "../../../lib/documentHead.ts"

/**
 * Loads the current user before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/profile")({
  head: () => ({ meta: [{ title: pageTitle("Profile") }] }),
  loader: () => preload([currentUserAtom]),
  component: ProfileScreen
})
