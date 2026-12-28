/**
 * The sidebar's account scope picker.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { ChevronDownIcon } from "@envoyos/tide-ui/icons"
import { AccountAvatar } from "@envoyos/tide-ui/tide/account-avatar"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useMemo, useRef, useState } from "react"

import { accountsAtom, accountScopeAtom } from "../../../atoms/accounts.ts"
import { idle } from "../../../components/Deferred.tsx"
import { useAccountRefs } from "../../../hooks/useAccountRef.ts"
import { MenuStandIn } from "./MenuStandIn.tsx"

const NO_ACCOUNTS: ReadonlyArray<Account> = []

// Inside the menu's trigger, so plain images: the trigger's label names them.
function Shown({ accounts }: { readonly accounts: ReadonlyArray<Account> }) {
  const refs = useAccountRefs(accounts)

  return (
    <span aria-hidden="true" className="flex -space-x-2">
      {accounts.map((account) => {
        const ref = refs.get(account.id)

        return ref === undefined ?
          null :
          (
            <AccountAvatar
              key={account.id}
              account={ref}
              size="sm"
              className="ring-2 ring-bg md:max-lg:[&:not(:first-child)]:hidden"
            />
          )
      })}
    </span>
  )
}

const TRIGGER =
  "h-12 w-full justify-start gap-2 rounded-full px-3 md:max-lg:size-12 md:max-lg:justify-center md:max-lg:p-0"

// The trigger draws on the first paint; its menu loads once the browser is idle, or when the trigger is pressed.
const ScopeMenu = idle(
  () => import("./ScopeMenu.tsx").then((module) => module.ScopeMenu),
  ({ standIn, onPress, children }) => (
    <MenuStandIn standIn={standIn} size="sm" className={TRIGGER} onPress={onPress}>
      {children}
    </MenuStandIn>
  )
)

/**
 * Shows which accounts the app is scoped to and opens the menu that changes it. Draws a placeholder while accounts load
 * and nothing when there are none. An empty scope shows every account.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ScopePicker() {
  const result = useAtomValue(accountsAtom)
  const accounts = AsyncResult.isSuccess(result) ? result.value : NO_ACCOUNTS
  const scope = useAtomValue(accountScopeAtom)

  const standIn = useRef<HTMLButtonElement>(null)
  const [pressed, setPressed] = useState(false)
  const picked = useMemo(() => accounts.filter((account) => scope.includes(account.id)), [accounts, scope])

  if (AsyncResult.isInitial(result)) {
    return <div aria-hidden="true" className="h-12 shrink-0 rounded-full bg-field md:max-lg:w-12" />
  }
  if (accounts.length === 0) return null

  const showsAll = picked.length === 0
  const shown = showsAll ? accounts : picked
  const shownLabel = showsAll && accounts.length > 1
    ? "All accounts"
    : shown.map((account) => `@${account.handle}`).join(", ")

  return (
    <ScopeMenu
      now={pressed}
      pressed={pressed}
      standIn={standIn}
      onPress={() => setPressed(true)}
      accounts={accounts}
      triggerClassName={TRIGGER}
    >
      <Shown accounts={shown.slice(0, 2)} />
      {/* The name is the visible text, so it always holds what the trigger shows (WCAG 2.5.3). */}
      <span className="sr-only">Accounts shown:</span>
      <span className="min-w-0 flex-1 truncate text-start md:max-lg:sr-only">{shownLabel}</span>
      <ChevronDownIcon aria-hidden="true" className="size-4 text-icon md:max-lg:hidden" />
    </ScopeMenu>
  )
}
