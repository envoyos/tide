/**
 * The accounts menu behind the scope picker.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtom } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { useHaptics } from "@envoyos/tide-ui/haptics"
import { LayersIcon } from "@envoyos/tide-ui/icons"
import { AccountAvatar } from "@envoyos/tide-ui/tide/account-avatar"
import { type ReactNode, useCallback, useMemo, useState } from "react"

import { accountScopeAtom } from "../../../atoms/accounts.ts"
import { useAccountRef } from "../../../hooks/useAccountRef.ts"
import { ALL_ACCOUNTS, toggleScope } from "../../../lib/accountScope.ts"
import { type MenuHandoff, standInFocused } from "./MenuStandIn.tsx"

function MenuAccount(
  { account, picked, onToggle }: {
    readonly account: Account
    readonly picked: boolean
    readonly onToggle: (account: Account) => void
  }
) {
  const ref = useAccountRef(account)
  const icon = useMemo(() => <AccountAvatar account={ref} size="xs" />, [ref])
  const toggle = useCallback(() => onToggle(account), [account, onToggle])

  return (
    <DropdownMenuCheckboxItem
      value={account.id}
      checked={picked}
      onCheckedChange={toggle}
      closeOnSelect={false}
      icon={icon}
    >
      @{account.handle}
    </DropdownMenuCheckboxItem>
  )
}

const ALL_ICON = <LayersIcon />

/**
 * Shows the accounts menu behind the scope picker's trigger. Each account toggles in or out of the scope and All
 * accounts clears it. The menu stays open while picking.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ScopeMenu({ accounts, triggerClassName, children, ...handoff }: MenuHandoff & {
  readonly accounts: ReadonlyArray<Account>
  readonly triggerClassName: string
  readonly children: ReactNode
}) {
  const [scope, setScope] = useAtom(accountScopeAtom)
  const haptic = useHaptics()
  const [focus] = useState(() => standInFocused(handoff))
  const ids = useMemo(() => accounts.map((account) => account.id), [accounts])

  const toggle = useCallback((account: Account) => {
    haptic("selection")
    setScope(toggleScope(scope, account.id, ids))
  }, [haptic, ids, scope, setScope])
  const all = useCallback(() => {
    haptic("selection")
    setScope(ALL_ACCOUNTS)
  }, [haptic, setScope])

  const showsAll = !accounts.some((account) => scope.includes(account.id))

  return (
    <DropdownMenu defaultOpen={handoff.pressed}>
      <DropdownMenuTrigger
        variant="ghost"
        size="sm"
        autoFocus={focus}
        className={triggerClassName}
      >
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[232px]">
        <DropdownMenuGroup>
          <DropdownMenuCheckboxItem
            value="all"
            checked={showsAll}
            onCheckedChange={all}
            closeOnSelect={false}
            icon={ALL_ICON}
          >
            All accounts
          </DropdownMenuCheckboxItem>
          <DropdownMenuSeparator />
          {accounts.map((account) => (
            <MenuAccount
              key={account.id}
              account={account}
              picked={scope.includes(account.id)}
              onToggle={toggle}
            />
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
