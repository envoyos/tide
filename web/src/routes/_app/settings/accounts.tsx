/**
 * The Settings Accounts page: connected and archived X accounts.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { accountOverviewsAtom, accountsAtom } from "../../../atoms/accounts.ts"
import { archivedAccountsAtom } from "../../../features/settings/atoms/settings.ts"
import { AccountsScreen } from "../../../features/settings/screens/AccountsScreen.tsx"
import { preload } from "../../../lib/atomRegistry.ts"
import { pageTitle } from "../../../lib/documentHead.ts"

/**
 * Loads the accounts, archived accounts and account overviews before showing.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/accounts")({
  head: () => ({ meta: [{ title: pageTitle("Accounts") }] }),
  loader: () => preload([accountsAtom, archivedAccountsAtom, accountOverviewsAtom]),
  component: AccountsScreen
})
