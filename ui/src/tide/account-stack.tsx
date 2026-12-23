import { AvatarGroup } from "../avatar.tsx"
import { Tooltip, TooltipContent, TooltipTrigger } from "../tooltip.tsx"
import { AccountAvatar, type AccountRef } from "./account-avatar.tsx"

// Apart from `AccountAvatar`, so a screen showing one avatar never downloads the tooltip's popup layer.

const handles = (accounts: ReadonlyArray<AccountRef>) => accounts.map((account) => `@${account.handle}`).join(", ")

/** Overlapping account avatars; the handles are in a tooltip and in the accessible name. */
export function AccountStack({
  accounts,
  label,
  size = "xs"
}: {
  readonly accounts: ReadonlyArray<AccountRef>
  /** What the accounts did, before their handles: "Seen by". */
  readonly label: string
  readonly size?: "xs" | "sm"
}) {
  const name = `${label} ${handles(accounts)}`
  return (
    <Tooltip>
      <TooltipTrigger aria-label={name} className="rounded-full">
        <AvatarGroup size={size} max={3} className="-space-x-1.5 *:ring-2">
          {accounts.map((account) => <AccountAvatar key={account.id} account={account} size={size} />)}
        </AvatarGroup>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  )
}
