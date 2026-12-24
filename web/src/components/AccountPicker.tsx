/**
 * Chips that pick the one account a screen shows.
 * @stability unstable
 * @since 0.0.1
 */
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { AccountAvatar } from "@envoyos/tide-ui/tide/account-avatar"
import { Toggle } from "@envoyos/tide-ui/toggle"
import { useCallback } from "react"

import { useAccountRef } from "../hooks/useAccountRef.ts"

const CHIP = cn(
  "h-9 shrink-0 gap-2 rounded-full bg-bg ps-1.5 pe-3.5 text-[14px] font-medium text-fg-muted shadow-hairline dark:bg-bg-2 dark:shadow-none",
  "hover:bg-bg-3 hover:text-fg data-pressed:bg-accent-100 data-pressed:text-accent-700 data-pressed:shadow-none",
  "data-pressed:hover:bg-accent-100 dark:data-pressed:text-accent active:scale-[.97]"
)

function AccountChip({
  account,
  picked,
  onPick
}: {
  readonly account: Account
  readonly picked: boolean
  readonly onPick: (account: AccountId) => void
}) {
  const ref = useAccountRef(account)
  const press = useCallback(() => onPick(account.id), [account.id, onPick])

  return (
    <Toggle
      pressed={picked}
      onPressedChange={press}
      title={`@${account.handle}`}
      className={cn(CHIP, !picked && "max-sm:size-10 max-sm:px-0")}
    >
      {/* The handle names the chip, kept for screen readers where the phone shows only the avatar. */}
      <span aria-hidden="true" className="contents">
        <AccountAvatar account={ref} size="xs" className="size-6" />
      </span>
      <span className={picked ? undefined : "max-sm:sr-only"}>@{account.handle}</span>
    </Toggle>
  )
}

/**
 * Shows which one account a screen shows, as chips: for screens that read one account at a time (activity, people's
 * lists). Draws nothing with one account.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AccountPicker({
  accounts,
  picked,
  onPick,
  className
}: {
  readonly accounts: ReadonlyArray<Account>
  readonly picked: AccountId
  readonly onPick: (account: AccountId) => void
  readonly className?: string
}) {
  if (accounts.length < 2) return null

  return (
    <fieldset className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}>
      <legend className="sr-only">Account</legend>
      {accounts.map((account) => (
        <AccountChip key={account.id} account={account} picked={account.id === picked} onPick={onPick} />
      ))}
    </fieldset>
  )
}
