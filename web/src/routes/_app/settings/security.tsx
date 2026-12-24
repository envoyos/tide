/**
 * The Settings Security page: the security log.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { securityLogAtom } from "../../../features/settings/atoms/settings.ts"
import { SecurityScreen } from "../../../features/settings/screens/SecurityScreen.tsx"
import { preload } from "../../../lib/atomRegistry.ts"
import { pageTitle } from "../../../lib/documentHead.ts"

/**
 * Loads the first page of the security log before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/security")({
  head: () => ({ meta: [{ title: pageTitle("Security") }] }),
  loader: () => preload([securityLogAtom("")]),
  component: SecurityScreen
})
