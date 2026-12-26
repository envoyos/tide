/**
 * The Settings Telegram page: the linked chat.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { telegramLinkAtom } from "../../../features/settings/atoms/settings.ts"
import { TelegramScreen } from "../../../features/settings/screens/TelegramScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

/**
 * Loads the Telegram link, settings and accounts before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/telegram")({
  head: () => ({ meta: [{ title: pageTitle("Telegram") }] }),
  loader: ({ context }) => preload(context, [telegramLinkAtom, settingsAtom, accountsAtom]),
  component: TelegramScreen
})
