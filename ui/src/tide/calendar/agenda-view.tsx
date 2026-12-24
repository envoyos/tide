// Adapted from calendarcn (src/components/agenda-view.tsx), MIT License, Copyright (c) 2026 Victor Nogueira.
// https://github.com/vmnog/calendarcn
//
// The coming days as a list, grouped by day, today always shown: the phone's fallback for reading a busy schedule.
// Posts planned together are listed together, the later under the earlier with "then" between them.
// calendarcn's month labels, week numbers, popovers and context menu are gone; a row opens the post.

import { clockText } from "@envoyos/tide-domain/time/Clock"
import { addDays, format, isSameDay, startOfDay } from "date-fns"
import { Fragment, useCallback, useMemo } from "react"

import type { HourCycle } from "../../format.ts"
import { cn } from "../../lib/cn.ts"
import { CalendarLoadingBar } from "./calendar-loading-bar.tsx"
import { minutesOfDay } from "./layout.ts"
import type { CalendarLink } from "./links.ts"
import type { CalendarAccount } from "./model.ts"
import { DAYS_OF } from "./period.ts"
import { BlockAvatar, blockColors, type BlockPost } from "./post-block.tsx"

export function AgendaView({
  from,
  today,
  posts,
  accounts,
  hourCycle,
  loading,
  links,
  onOpen
}: {
  readonly from: Date
  readonly today: Date
  readonly posts: ReadonlyArray<BlockPost>
  readonly accounts: ReadonlyMap<string, CalendarAccount>
  readonly hourCycle: HourCycle
  readonly loading: boolean
  readonly links?: ReadonlyArray<CalendarLink> | undefined
  readonly onOpen: (id: string) => void
}) {
  const shown = useMemo(() => {
    const first = startOfDay(from)
    const end = addDays(first, DAYS_OF.agenda)
    return posts.filter((post) => post.start >= first && post.start < end)
  }, [from, posts])
  // Each linked pair as the earlier post and the one that follows it, among the posts listed: a post whose partner is
  // off the list stands on its own day. Ties go by id, so a chain never loops.
  const next = useMemo(() => {
    const byId = new Map(shown.map((post) => [post.id, post]))
    const earlier = (a: BlockPost, b: BlockPost) =>
      a.start.getTime() < b.start.getTime() || (a.start.getTime() === b.start.getTime() && a.id < b.id)
    return new Map((links ?? []).flatMap((link) => {
      const a = byId.get(link.from)
      const b = byId.get(link.to)
      if (a === undefined || b === undefined || a === b) return []
      return [earlier(a, b) ? [a.id, b] as const : [b.id, a] as const]
    }))
  }, [links, shown])
  const following = useMemo(() => new Set([...next.values()].map((post) => post.id)), [next])
  /** The posts that follow `post`, each after the one before it: a chain A, B, C lists B and C under A. */
  const thenOf = (post: BlockPost): ReadonlyArray<BlockPost> => {
    const chain: Array<BlockPost> = []
    for (let then = next.get(post.id); then !== undefined; then = next.get(then.id)) chain.push(then)
    return chain
  }
  const days = Array.from({ length: DAYS_OF.agenda }, (_, index) => addDays(startOfDay(from), index))
    .map((date) => ({
      date,
      posts: shown.filter((post) => isSameDay(post.start, date)).sort((a, b) => a.start.getTime() - b.start.getTime())
    }))
    .filter((day) => day.posts.length > 0 || isSameDay(day.date, today))

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={loading || undefined}>
      {loading ? <CalendarLoadingBar className="top-0 bottom-auto" /> : null}
      {days.map((day) => {
        const isToday = isSameDay(day.date, today)
        return (
          <section
            key={day.date.toISOString()}
            aria-label={format(day.date, "EEEE, MMMM d")}
            className="flex gap-3 border-b border-hairline px-4 py-3"
          >
            <div aria-hidden="true" className="flex w-10 shrink-0 flex-col items-center gap-1 pt-0.5">
              <span className={cn("text-[11px] uppercase", isToday ? "font-semibold text-fg" : "text-fg-muted")}>
                {format(day.date, "EEE")}
              </span>
              <span
                className={cn(
                  "inline-flex size-7 items-center justify-center rounded-full text-[15px] tabular",
                  isToday ? "bg-accent-solid font-semibold text-white" : "text-fg"
                )}
              >
                {format(day.date, "d")}
              </span>
            </div>
            <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
              {day.posts.length === 0 ? <li className="pt-1.5 text-[14px] text-fg-muted">Nothing planned</li> : null}
              {day.posts.filter((post) => !following.has(post.id)).map((post) => (
                <li key={post.id} className="flex flex-col gap-1">
                  <AgendaRow
                    post={post}
                    account={accounts.get(post.accountId)}
                    hourCycle={hourCycle}
                    onOpen={onOpen}
                  />
                  {thenOf(post).map((then) => (
                    <Fragment key={then.id}>
                      <span className="ps-3.5 text-[12px] leading-4 text-fg-subtle">then</span>
                      <AgendaRow
                        post={then}
                        account={accounts.get(then.accountId)}
                        hourCycle={hourCycle}
                        onOpen={onOpen}
                        {...(isSameDay(then.start, post.start) ? {} : { day: format(then.start, "EEE") })}
                      />
                    </Fragment>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function AgendaRow({
  post,
  account,
  hourCycle,
  day,
  onOpen
}: {
  readonly post: BlockPost
  readonly account: CalendarAccount | undefined
  readonly hourCycle: HourCycle
  /** Its day, when it sits under a post of another day. */
  readonly day?: string
  readonly onOpen: (id: string) => void
}) {
  const open = useCallback(() => onOpen(post.id), [onOpen, post.id])
  const colors = useMemo(() => blockColors(account?.color ?? "var(--color-icon)"), [account?.color])
  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        "relative flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-[10px] py-2 pr-3 pl-3.5 text-left outline-none focus-ring press",
        post.state === "scheduled" && "bg-(--block-tint)",
        post.state === "posted" && "bg-(--block-quiet)",
        post.state === "proposed" && "border border-dashed border-(--block-line)"
      )}
      style={colors}
    >
      {post.state === "proposed"
        ? null
        : (
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-1.5 left-1.5 w-[2px] rounded-full",
              post.state === "posted" ? "bg-(--block-line)" : "bg-(--block)"
            )}
          />
        )}
      <span className="w-11 shrink-0 text-[13px] font-medium text-fg tabular">
        {day === undefined ? null : <span className="block text-[11px] font-normal text-fg-muted">{day}</span>}
        {clockText(minutesOfDay(post.start), hourCycle)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] text-fg">{post.text}</span>
        <span className="flex min-w-0 items-center gap-1.5 truncate text-[12px] text-fg-muted">
          {account === undefined ? null : <BlockAvatar account={account} />}
          @{account?.handle}
          {post.state === "posted" ? `, ${post.outcome ?? "posted"}` : ""}
          {post.state === "proposed" ? ", suggested time" : ""}
        </span>
      </span>
    </button>
  )
}
