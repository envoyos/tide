/**
 * Activity's Timeline view: everything the account did, by day and by session.
 * @stability unstable
 * @since 0.0.1
 */
import type { ActivityItem, ActivityKind, BrowsingSession } from "@envoyos/tide-domain/activity/Activity"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { Button } from "@envoyos/tide-ui/button"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { Empty } from "@envoyos/tide-ui/empty"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { FunnelIcon, MousePointerIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { SessionBlock } from "@envoyos/tide-ui/tide/activity/session-block"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { Fragment, useCallback, useEffect, useMemo, useState } from "react"

import { ListFooter } from "../../../components/ListFooter.tsx"
import { SAMPLE_SESSION } from "../../../components/skeletonSamples.ts"
import { WindowList } from "../../../components/WindowList.tsx"
import { useNow } from "../../../hooks/useNow.ts"
import { usePaged } from "../../../hooks/usePaged.ts"
import { sessionPages, timelinePages } from "../atoms/activity.ts"
import {
  clickRuns,
  groupBySession,
  type SessionGroup,
  sessionsReach,
  type TimelineLine,
  timelineLines
} from "../model/sessions.ts"
import { LinkedActivityRow } from "./ActivityLinks.tsx"

const CURSOR = <MousePointerIcon />
const FUNNEL = <FunnelIcon />

const SAMPLE_ROWS = [0, 1, 2, 3].map((index) => (
  <li key={index} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-start gap-3 py-3">
    <span className="size-8 rounded-[10px]" />
    <span className="flex flex-col gap-1">
      <span className="h-5 w-3/5">Liked a post by someone</span>
      <span className="h-[18px] w-4/5">The opening words of the post it was about</span>
    </span>
    <span className="h-5 w-10">00:00</span>
  </li>
))
// A placeholder's shape only: its times are never read.
const SAMPLE_BLOCK = <SessionBlock session={SAMPLE_SESSION}>{SAMPLE_ROWS}</SessionBlock>
const SAMPLE = (
  <div className="flex flex-col gap-3">
    <span className="h-6 w-24">Today</span>
    {SAMPLE_BLOCK}
  </div>
)

const keyOf = (line: TimelineLine) => line.key

// Items carry no id, and two can share a time and kind (a double click), so a repeat of one takes a count.
const itemKeys = (items: ReadonlyArray<ActivityItem>): ReadonlyArray<string> => {
  const seen = new Map<string, number>()

  return items.map((item) => {
    const base = `${item.at.epochMilliseconds}-${item.kind}`
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)

    return count === 0 ? base : `${base}-${count}`
  })
}

function Events({ group }: { readonly group: SessionGroup }) {
  const runs = clickRuns(group.items)
  const keys = itemKeys(runs.map((run) => run.first))

  return runs.map(({ first, repeats }, index) => (
    <Fragment key={keys[index]}>
      <LinkedActivityRow item={first} />
      {repeats.length > 0 && (
        <li className="pb-2">
          <Collapsible>
            <CollapsibleTrigger className="ms-10 self-start py-1 text-[13px]">
              {repeats.length} more {repeats.length === 1 ? "click" : "clicks"} here
            </CollapsibleTrigger>
            <CollapsiblePanel>
              <ul>
                <Repeats items={repeats} />
              </ul>
            </CollapsiblePanel>
          </Collapsible>
        </li>
      )}
    </Fragment>
  ))
}

function Repeats({ items }: { readonly items: ReadonlyArray<ActivityItem> }) {
  const keys = itemKeys(items)

  return items.map((item, index) => <LinkedActivityRow key={keys[index]} item={item} />)
}

function Loose({ group }: { readonly group: SessionGroup }) {
  return (
    <section
      aria-label="Outside a session"
      className="rounded-[14px] bg-bg px-4 shadow-card sm:px-5 dark:bg-bg-2"
    >
      <ul className="[&>li+li]:shadow-[inset_0_1px_0_var(--color-hairline)]">
        <Events group={group} />
      </ul>
    </section>
  )
}

function Line({ line }: { readonly line: TimelineLine }) {
  if (line._tag === "Day") {
    return <h2 className="px-0.5 pt-3 text-[15px] leading-5 font-semibold text-fg">{line.label}</h2>
  }
  const { group } = line

  return group.session === null ?
    <Loose group={group} /> :
    (
      <SessionBlock session={group.session}>
        <Events group={group} />
      </SessionBlock>
    )
}

/**
 * The account's sessions back past the oldest item loaded: its first page starts with the timeline's, and older pages
 * load only once the timeline reaches past them. `undefined` until they first reach the items; after that, the items
 * a newer page brings group as soon as their sessions load, and the sessions read before stay.
 */
function useCoveringSessions(account: AccountId, items: ReadonlyArray<ActivityItem> | undefined): {
  readonly items: ReadonlyArray<BrowsingSession> | undefined
  readonly failed: boolean
  readonly retry: () => void
} {
  const sessions = usePaged(sessionPages, account)
  const { more, loadMore } = sessions
  const oldest = items?.at(-1)?.at.epochMilliseconds
  const reached = items !== undefined && sessions.items !== undefined &&
    (oldest === undefined || more === "done" || sessionsReach(sessions.items, oldest))

  useEffect(() => {
    if (items !== undefined && !reached && more === "idle") loadMore()
  }, [items, loadMore, more, reached])

  const [shown, setShown] = useState<AccountId>()
  if (reached && shown !== account) setShown(account)

  return {
    items: reached || shown === account ? sessions.items : undefined,
    failed: sessions.failed || more === "failed",
    retry: sessions.retry
  }
}

/**
 * Everything one account did on X, newest first, by day and then by session: each session's summary over its rows.
 * Older pages load as the reader nears the end.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TimelineView({
  account,
  kinds,
  onShowEverything
}: {
  readonly account: AccountId
  readonly kinds: ReadonlyArray<ActivityKind> | undefined
  readonly onShowEverything: () => void
}) {
  const now = useNow(60_000)
  const format = useFormat()
  const list = usePaged(timelinePages, kinds === undefined ? { account } : { account, kinds })
  const sessions = useCoveringSessions(account, list.items)

  const lines = useMemo(
    () =>
      list.items === undefined || sessions.items === undefined ?
        undefined :
        timelineLines(groupBySession(list.items, sessions.items), now, format),
    [format, list.items, now, sessions.items]
  )
  const renderLine = useCallback((line: TimelineLine) => <Line line={line} />, [])
  const showAll = useMemo(
    () => <Button variant="secondary" onClick={onShowEverything}>Show everything</Button>,
    [onShowEverything]
  )

  if (list.failed || sessions.failed) {
    return <LoadProblem onRetry={list.failed ? list.retry : sessions.retry}>Couldn't load your activity.</LoadProblem>
  }
  if (lines === undefined) {
    return <Skeleton loading label="Loading your activity">{SAMPLE}</Skeleton>
  }
  if (lines.length === 0) {
    return kinds === undefined ?
      (
        <Empty
          icon={CURSOR}
          title="Nothing captured yet"
          description="Browse X with the extension on, and what you read and do shows up here."
        />
      ) :
      <Empty icon={FUNNEL} title="No activity matches these filters" actions={showAll} />
  }

  return (
    <div className="flex flex-col gap-3">
      <WindowList items={lines} keyOf={keyOf} estimate={360} render={renderLine} label="Sessions" />
      <ListFooter list={list} loading={SAMPLE_BLOCK_LOADING} problem="Couldn't load older activity." />
    </div>
  )
}

const SAMPLE_BLOCK_LOADING = <Skeleton loading label="Loading older activity">{SAMPLE_BLOCK}</Skeleton>
