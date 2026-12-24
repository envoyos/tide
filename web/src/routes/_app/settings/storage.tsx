/**
 * The Settings Storage page.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { storageAtom } from "../../../features/settings/atoms/settings.ts"
import { StorageScreen } from "../../../features/settings/screens/StorageScreen.tsx"
import { preload } from "../../../lib/atomRegistry.ts"
import { pageTitle } from "../../../lib/documentHead.ts"

/**
 * Loads storage use before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/storage")({
  head: () => ({ meta: [{ title: pageTitle("Storage") }] }),
  loader: () => preload([storageAtom]),
  component: StorageScreen
})
