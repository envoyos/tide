/**
 * The X accounts list, with archived accounts below.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { Empty } from "@envoyos/tide-ui/empty"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import * as AsyncResult from "effect/reactivity/AsyncResult"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { CaptureSetup } from "../../../components/CaptureSetup.tsx"
import { SAMPLE_ACCOUNTS } from "../../../components/skeletonSamples.ts"
import { archivedAccountsAtom } from "../atoms/settings.ts"
import { AccountRow, ArchivedRow } from "../components/AccountRow.tsx"
import { Loaded } from "../components/Loaded.tsx"

/**
 * Shows the user's X accounts, each linking to its page, then the archived ones to restore. With no accounts it
 * explains how the first capture adds one.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function AccountsScreen() {
  const archived = useAtomValue(archivedAccountsAtom)

  return (
    <>
      <Loaded atom={accountsAtom} sample={SAMPLE_ACCOUNTS} what="your accounts">{renderAccounts}</Loaded>
      {AsyncResult.isSuccess(archived) && archived.value.length > 0 ?
        (
          <SettingsSection title="Archived" description="History is kept.">
            {archived.value.map((account) => <ArchivedRow key={account.id} account={account} />)}
          </SettingsSection>
        ) :
        null}
    </>
  )
}

function renderAccounts(accounts: ReadonlyArray<Account>) {
  if (accounts.length === 0) {
    return (
      <Empty
        title="No X accounts yet"
        actions={<CaptureSetup />}
        description="Pair the extension, then visit X while signed in. Your first capture adds the account here."
      />
    )
  }

  return accounts.map((account) => <AccountRow key={account.id} account={account} />)
}
