/**
 * The accounts in scope and their followers, as Home shows them.
 * @stability unstable
 * @since 0.1.0
 */
import type { Account, AccountOverview } from "@envoyos/tide-domain/accounts/Account"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { Item, ItemGroup, ItemLink } from "@envoyos/tide-ui/item"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { AccountAvatar, type AccountRef } from "@envoyos/tide-ui/tide/account-avatar"
import { Link } from "@tanstack/react-router"

/**
 * Shows each account's followers and what they gained or lost in seven days, opening its Growth.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function AccountsGlance({ accounts, refs, overviews }: {
  readonly accounts: ReadonlyArray<Account>
  readonly refs: ReadonlyMap<string, AccountRef>
  /** `undefined` until they load: the rows keep their place. */
  readonly overviews: ReadonlyArray<AccountOverview> | undefined
}) {
  const format = useFormat()

  return (
    <ItemGroup>
      {accounts.map((account) => {
        const ref = refs.get(account.id)!
        const overview = overviews?.find((each) => each.account.id === account.id)
        const followers = overview?.followers ?? null
        const weekAgo = overview?.followersWeekAgo ?? null
        const change = followers === null || weekAgo === null ? null : followers - weekAgo

        return (
          <Item
            key={account.id}
            interactive
            media={<AccountAvatar account={ref} size="md" />}
            title={
              <ItemLink render={<Link to="/growth" search={{ account: account.id }} />}>
                {ref.name || `@${account.handle}`}
              </ItemLink>
            }
            description={ref.name ? `@${account.handle}` : undefined}
            actions={
              <span className="pointer-events-none grid justify-items-end tabular">
                <span className="text-[15px] leading-5 font-semibold text-fg">
                  {followers === null ? "—" : format.number(followers)}
                  <span className="sr-only">{" followers"}</span>
                </span>
                {change === null ? null : (
                  <span
                    className={cn(
                      "text-[13px] leading-[18px]",
                      change > 0 ? "text-valid-fg" : change < 0 ? "text-danger-fg" : "text-fg-muted"
                    )}
                  >
                    {format.number(change, { signed: true })} this week
                  </span>
                )}
              </span>
            }
          />
        )
      })}
    </ItemGroup>
  )
}
