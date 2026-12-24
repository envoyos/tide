/**
 * The Library Saved page.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { SavedScreen } from "../../../features/library/screens/SavedScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"

/**
 * Shows the posts saved on X.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/library/saved")({
  head: () => ({ meta: [{ title: pageTitle("Saved") }] }),
  component: SavedScreen
})
