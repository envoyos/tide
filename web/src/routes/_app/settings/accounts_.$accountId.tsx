import { AccountId } from "@envoyos/tide-domain/Ids"
import { createFileRoute, notFound } from "@tanstack/react-router"
import * as Schema from "effect/Schema"
import { accountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { AccountScreen } from "../../../features/settings/screens/AccountScreen.tsx"
import { preload } from "../../../lib/atomRegistry.ts"
import { pageTitle } from "../../../lib/documentHead.ts"

const isAccountId = Schema.is(AccountId)

export const Route = createFileRoute("/_app/settings/accounts_/$accountId")({
  params: {
    parse: ({ accountId }) => {
      if (!isAccountId(accountId)) throw notFound()
      return { accountId }
    },
    stringify: ({ accountId }) => ({ accountId })
  },
  head: () => ({ meta: [{ title: pageTitle("X account") }] }),
  loader: () => preload([accountsAtom, settingsAtom]),
  component: AccountRoute
})

function AccountRoute() {
  const { accountId } = Route.useParams()
  return <AccountScreen key={accountId} id={accountId} />
}
