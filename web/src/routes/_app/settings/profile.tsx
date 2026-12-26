/**
 * The Settings Profile page.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { currentUserAtom } from "../../../atoms/session.ts"
import { ProfileScreen } from "../../../features/settings/screens/ProfileScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Loads the current user before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/profile")({
  head: () => ({ meta: [{ title: pageTitle("Profile") }] }),
  loader: ({ context }) => preload(context, [currentUserAtom]),
  component: ProfileScreen
})
