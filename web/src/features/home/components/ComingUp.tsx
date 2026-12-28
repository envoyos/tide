/**
 * The next scheduled posts, as Home shows them.
 * @stability unstable
 * @since 0.1.0
 */
import { textOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { ItemGroup, ItemLink, itemVariants } from "@envoyos/tide-ui/item"
import { AccountAvatar, type AccountRef } from "@envoyos/tide-ui/tide/account-avatar"
import { Link } from "@tanstack/react-router"

const DAY = 86_400_000

/**
 * Shows when each post goes out and how it starts, opening its day in the Calendar.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function ComingUp({ posts, accounts, now }: {
  readonly posts: ReadonlyArray<{ readonly item: Suggestion; readonly at: number }>
  readonly accounts: ReadonlyMap<string, AccountRef>
  readonly now: number
}) {
  const format = useFormat()
  const today = format.dayKey(now)
  const tomorrow = format.dayKey(now + DAY)

  return (
    <ItemGroup>
      {posts.map(({ item, at }) => {
        const day = format.dayKey(at)

        return (
          <article
            key={item.id}
            data-slot="item"
            className={itemVariants({ interactive: true, className: "items-start" })}
          >
            <AccountAvatar account={accounts.get(item.accountId)!} size="sm" />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <h3 className="text-[13px] leading-[18px] text-fg-muted tabular">
                <ItemLink render={<Link to="/calendar" search={{ week: day, view: "day" }} />}>
                  <time dateTime={new Date(at).toISOString()}>
                    {day === today ? "Today" : day === tomorrow ? "Tomorrow" : format.date(at, { weekday: true })}
                    {" at "}
                    {format.time(at)}
                  </time>
                </ItemLink>
              </h3>
              <p className="line-clamp-2 text-[14px] leading-5 text-fg [overflow-wrap:anywhere]">
                {textOf(effectiveDraft(item))}
              </p>
            </div>
          </article>
        )
      })}
    </ItemGroup>
  )
}
