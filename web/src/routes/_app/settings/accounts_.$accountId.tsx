/**
 * The Settings page for one X account.
 * @stability unstable
 * @since 0.0.1
 */
import { AccountId } from "@envoyos/tide-domain/Ids"
import { createFileRoute, notFound } from "@tanstack/react-router"
import * as Schema from "effect/Schema"
import { useMemo } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { AccountMemory } from "../../../features/memory/components/AccountMemory.tsx"
import { AccountScreen } from "../../../features/settings/screens/AccountScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { preload } from "../../../lib/preload.ts"

const isAccountId = Schema.is(AccountId)

/**
 * Shows one X account's settings. An identifier that isn't an account ID shows the not-found screen. Loads the accounts
 * and settings before showing, and remounts the screen when the account changes.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/accounts_/$accountId")({
  params: {
    parse: ({ accountId }) => {
      if (!isAccountId(accountId)) throw notFound()

      return { accountId }
    },
    stringify: ({ accountId }) => ({ accountId })
  },
  head: () => ({ meta: [{ title: pageTitle("X account") }] }),
  loader: ({ context }) => preload(context, [accountsAtom, settingsAtom]),
  component: AccountRoute
})

function AccountRoute() {
  const { accountId } = Route.useParams()
  const memory = useMemo(() => <AccountMemory account={accountId} />, [accountId])

  return <AccountScreen key={accountId} id={accountId} memory={memory} />
}
