/**
 * Rows for the X accounts list: an account linking to its page, the archive action, and an archived account to restore.
 * @stability unstable
 * @since 0.0.1
 */
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { AccountAvatar } from "@envoyos/tide-ui/tide/account-avatar"
import { SettingsRow } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import { Link, useNavigate } from "@tanstack/react-router"
import * as Exit from "effect/Exit"
import { ArchiveRestoreIcon, ChevronRightIcon } from "lucide-react"
import { useCallback, useMemo } from "react"

import { useAccountRef } from "../../../hooks/useAccountRef.ts"
import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import { archiveAccountAtom, restoreAccountAtom } from "../atoms/settings.ts"
import { ROLES } from "../model/accountForm.ts"

const ROLE_LABEL = new Map(ROLES)

/**
 * Shows an account in the list with its avatar, handle, role and name, linking to its settings page. An unverified
 * account carries a badge.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function AccountRow({ account }: { readonly account: Account }) {
  const ref = useAccountRef(account)
  const params = useMemo(() => ({ accountId: account.id }), [account.id])

  return (
    <Link
      to="/settings/accounts/$accountId"
      params={params}
      className="-mx-3 flex min-w-0 items-center gap-3 rounded-2xl px-3 py-3.5 focus-ring hover:bg-hover active:bg-pressed"
    >
      <AccountAvatar account={ref} size="lg" />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold">
          <span className="truncate">@{account.handle}</span>
          {account.verifiedAt === null && <Badge tone="paused" size="sm">Not verified</Badge>}
        </div>
        <span className="truncate text-sm text-fg-muted">
          {ROLE_LABEL.get(account.role)}
          {ref.name && ref.name !== account.handle ? ", " + ref.name : null}
        </span>
      </div>
      <ChevronRightIcon className="size-4 text-icon" aria-hidden="true" />
    </Link>
  )
}

/**
 * Shows the archive action for an account. Archiving returns to the accounts list and says how to restore it; a failure
 * stays on the page and says so in a toast.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ArchiveRow({ account }: { readonly account: Account }) {
  const navigate = useNavigate()
  const archive = useIsolatedWrite(archiveAccountAtom)
  const archiveNow = useCallback(() =>
    archive(account.id).then((exit) => {
      if (Exit.isSuccess(exit)) {
        void navigate({ to: "/settings/accounts", replace: true })
        toast.success({ title: `@${account.handle} is archived`, description: "Restore it from Archived any time." })
      } else {
        toast.error({ title: `@${account.handle} wasn't archived`, description: "Try again in a moment." })
      }
    }), [account.handle, account.id, archive, navigate])

  return (
    <SettingsRow
      title="Archive account"
      description="Pauses suggestions and reminders until restored."
      stack
    >
      <Button variant="outline" size="sm" onClick={archiveNow}>Archive</Button>
    </SettingsRow>
  )
}

/**
 * An archived account: kept with its history, no suggestions or reminders; restored in one press.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ArchivedRow({ account }: { readonly account: Account }) {
  const ref = useAccountRef(account)
  const avatar = useMemo(() => <AccountAvatar account={ref} size="md" className="grayscale" />, [ref])
  const restore = useIsolatedWrite(restoreAccountAtom)

  const restoreNow = useCallback(() =>
    restore(account.id).then((exit) => {
      if (Exit.isSuccess(exit)) toast.success({ title: `@${account.handle} is back` })
      else toast.error({ title: `@${account.handle} is still archived`, description: "Try again in a moment." })
    }), [account.handle, account.id, restore])

  return (
    <SettingsRow
      media={avatar}
      title={`@${account.handle}`}
    >
      <Button variant="outline" size="sm" onClick={restoreNow}>
        <ArchiveRestoreIcon aria-hidden="true" />
        Restore
      </Button>
    </SettingsRow>
  )
}
