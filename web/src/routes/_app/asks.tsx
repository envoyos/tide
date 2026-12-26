/**
 * The Asks page: past conversations with Ask.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { AsksScreen } from "../../features/ask/screens/AsksScreen.tsx"
import { pageTitle } from "../../lib/documentHead.ts"
import { appName } from "../../lib/session/identity.ts"

/**
 * Lists past Ask conversations. It loads nothing before showing; the list pages in on its own.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/asks")({
  head: () => ({ meta: [{ title: pageTitle(`Ask ${appName}`) }] }),
  component: AsksScreen
})
