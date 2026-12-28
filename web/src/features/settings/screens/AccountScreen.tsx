/**
 * The settings page for one X account: its colour, role, writing brief and archiving.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { buttonVariants } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import { AtSignIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { AccountAvatar } from "@envoyos/tide-ui/tide/account-avatar"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { Link } from "@tanstack/react-router"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import type { ReactNode } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { SAMPLE_ACCOUNTS } from "../../../components/skeletonSamples.ts"
import { useAccountRef } from "../../../hooks/useAccountRef.ts"
import { AccountEditor } from "../components/AccountEditor.tsx"
import { ArchiveRow } from "../components/AccountRow.tsx"
import { BriefEditor, BriefFields } from "../components/BriefEditor.tsx"

const AT = <AtSignIcon />
const BACK = (
  <Link to="/settings/accounts" className={buttonVariants({ variant: "secondary" })}>Back to X accounts</Link>
)

/**
 * Shows the account with id `id`: its avatar and handle, colour and role, writing brief, `memory` and archive action. Shows a
 * skeleton while accounts and settings load, a retry when either fails, and an empty state when no account has that id.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function AccountScreen({ id, memory }: { readonly id: string; readonly memory?: ReactNode }) {
  const accounts = useAtomValue(accountsAtom)
  const settings = useAtomValue(settingsAtom)
  const retryAccounts = useAtomRefresh(accountsAtom)
  const retrySettings = useAtomRefresh(settingsAtom)

  if (AsyncResult.isFailure(accounts)) {
    return <LoadProblem onRetry={retryAccounts}>Couldn't load your accounts.</LoadProblem>
  }

  if (AsyncResult.isFailure(settings)) {
    return <LoadProblem onRetry={retrySettings}>Couldn't load your settings.</LoadProblem>
  }

  if (!AsyncResult.isSuccess(accounts) || !AsyncResult.isSuccess(settings)) {
    return (
      <Skeleton loading label="Loading account">
        <AccountDetails account={SAMPLE_ACCOUNTS[0]!} timeZone="UTC" loading />
      </Skeleton>
    )
  }

  const account = accounts.value.find((item) => item.id === id)
  if (!account) {
    return (
      <Empty
        icon={AT}
        title="This account doesn't exist"
        description="The link may be old, or the account was removed."
        actions={BACK}
      />
    )
  }

  return <AccountDetails account={account} timeZone={settings.value.timeZone} memory={memory} />
}

function AccountDetails(
  { account, timeZone, memory, loading = false }: {
    readonly loading?: boolean
    readonly account: Account
    readonly timeZone: string
    readonly memory?: ReactNode
  }
) {
  const ref = useAccountRef(account)

  return (
    <div className="grid min-w-0 gap-5">
      <div className="flex min-w-0 items-center gap-3">
        <AccountAvatar account={ref} size="lg" />
        <div className="grid min-w-0">
          <h2 className="truncate text-lg font-bold">{ref.name || account.handle}</h2>
          <span className="truncate text-sm text-fg-muted">@{account.handle}</span>
        </div>
      </div>
      <AccountEditor account={account} />
      <SettingsSection title="Writing brief">
        {loading
          ? <BriefFields account={account} timeZone={timeZone} />
          : <BriefEditor account={account} timeZone={timeZone} />}
      </SettingsSection>
      {memory}
      <div className="border-t border-border pt-2">
        <ArchiveRow account={account} />
      </div>
    </div>
  )
}
