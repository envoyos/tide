/**
 * The suggestion each account should look at first, as Home shows it.
 * @stability unstable
 * @since 0.1.0
 */
import { textOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { ItemGroup, ItemLink, itemVariants } from "@envoyos/tide-ui/item"
import { AccountAvatar, type AccountRef } from "@envoyos/tide-ui/tide/account-avatar"
import { KIND_WORDS } from "@envoyos/tide-ui/tide/suggestions/kind-words"
import { Link } from "@tanstack/react-router"

const review = <Link to="/suggestions" search={{ order: "priority", show: "all" }} />

/**
 * Shows each suggestion as a row with the draft's first lines, opening Suggestions in the order Home picked them by.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function ReviewNext({ suggestions, accounts }: {
  readonly suggestions: ReadonlyArray<Suggestion>
  readonly accounts: ReadonlyMap<string, AccountRef>
}) {
  return (
    <ItemGroup>
      {suggestions.map((suggestion) => {
        const account = accounts.get(suggestion.accountId)!

        return (
          <article
            key={suggestion.id}
            data-slot="item"
            className={itemVariants({ size: "lg", interactive: true, className: "items-start" })}
          >
            <AccountAvatar account={account} size="md" />
            <div className="grid min-w-0 flex-1 gap-1">
              <h3 className="truncate text-[13px] leading-[18px] text-fg-muted">
                <ItemLink render={review}>
                  {KIND_WORDS[suggestion.kind]} for @{account.handle}
                </ItemLink>
              </h3>
              <p className="line-clamp-3 text-[15px] leading-[22px] text-fg text-pretty [overflow-wrap:anywhere]">
                {textOf(effectiveDraft(suggestion))}
              </p>
            </div>
          </article>
        )
      })}
    </ItemGroup>
  )
}
