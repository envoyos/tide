/**
 * The aside beside the timeline: a summary of recent sessions and shortcuts into the Library.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { BookmarkIcon, HeartIcon, MessageCircleIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { Link } from "@tanstack/react-router"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useMemo } from "react"

import { sessionPages } from "../atoms/activity.ts"

const shortcuts = [
  ["liked", "Liked posts", HeartIcon],
  ["replied", "Posts you replied to", MessageCircleIcon],
  ["bookmarked", "Bookmarks", BookmarkIcon]
] as const

function Summary({ account }: { readonly account: AccountId }) {
  const sessions = useAtomValue(sessionPages.page(account))
  if (AsyncResult.isFailure(sessions)) return null

  const recent = AsyncResult.isSuccess(sessions) ? sessions.value.items.slice(0, 5) : undefined
  if (recent?.length === 0) return null

  const minutes = Math.round(
    (recent ?? []).reduce(
      (total, session) => total + session.endedAt.epochMilliseconds - session.startedAt.epochMilliseconds,
      0
    ) / 60000
  )

  return (
    <Skeleton loading={!recent} label="Loading session summary">
      <section className="grid gap-3 rounded-2xl border border-divider p-4">
        <h2 className="text-[15px] font-semibold">
          {recent?.length === 1 ? "Last session" : `Last ${recent?.length ?? 5} sessions`}
        </h2>
        <dl className="grid grid-cols-3 gap-2">
          {Object.entries({
            "Minutes": minutes || "<1",
            "Read": recent?.reduce((sum, session) => sum + session.read, 0) ?? 0,
            "Engaged": recent?.reduce((sum, session) => sum + session.engaged, 0) ?? 0
          }).map(([name, count]) => (
            <div key={name} className="flex flex-col-reverse">
              <dt className="text-[13px] text-fg-muted">{name}</dt>
              <dd className="text-xl font-semibold tabular">{count}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Skeleton>
  )
}

/**
 * Sums up the account's last five sessions (minutes, posts read and engaged) and links to its liked, replied and
 * bookmarked posts in the Library. The summary hides when the sessions fail to load or there are none.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function RecentSessions({ account }: { readonly account: AccountId }) {
  const links = useMemo(() => shortcuts.map(([did, title, Icon]) => ({ search: { account, did }, title, Icon })), [
    account
  ])

  return (
    <aside className="grid min-w-0 gap-4">
      <Summary account={account} />
      <nav aria-label="Find posts in Library" className="hidden lg:grid">
        <h2 className="px-3 pb-1 text-[13px] font-semibold text-fg-muted">Find in Library</h2>
        {links.map(({ search, title, Icon }) => (
          <Link
            key={search.did}
            to="/library"
            search={search}
            className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium outline-none focus-ring hover:bg-field"
          >
            <Icon aria-hidden="true" className="size-4 text-fg-muted" />
            {title}
          </Link>
        ))}
      </nav>
    </aside>
  )
}
