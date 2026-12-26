/**
 * The Settings AI page: model status and spending.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { modelsStatusAtom } from "../../../atoms/models.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { modelsSpendAtom } from "../../../features/settings/atoms/settings.ts"
import { AiScreen } from "../../../features/settings/screens/AiScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Loads the model status, spending and settings before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/ai")({
  head: () => ({ meta: [{ title: pageTitle("AI") }] }),
  loader: ({ context }) => preload(context, [modelsStatusAtom, modelsSpendAtom, settingsAtom]),
  component: AiScreen
})
