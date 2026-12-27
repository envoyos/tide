/**
 * The Calendar screen: the accounts' scheduled and posted posts on a week grid, and the tray of drafts waiting for a
 * time.
 * @stability unstable
 * @since 0.0.1
 */
import { TZDate } from "@date-fns/tz"
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { Conflict } from "@envoyos/tide-domain/Errors"
import { SuggestionId } from "@envoyos/tide-domain/Ids"
import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import { Empty } from "@envoyos/tide-ui/empty"
import { CalendarIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import {
  type CalendarDraft,
  type CalendarPost,
  type CalendarView,
  PostCalendar
} from "@envoyos/tide-ui/tide/calendar/post-calendar"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { toast } from "@envoyos/tide-ui/toast"
import { format, parseISO, startOfToday } from "date-fns"
import * as Cause from "effect/Cause"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type ReactNode, useCallback, useContext, useMemo, useState } from "react"
import { useMediaQuery } from "usehooks-ts"

import { scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { scopedBestTimesAtom } from "../../../atoms/bestTimes.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { CaptureSetup } from "../../../components/CaptureSetup.tsx"
import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import { activityAt } from "../../../lib/bestTimes.ts"
import { calendarAtom, type CalendarData, scheduleAtom, unscheduleAtom } from "../atoms/calendar.ts"
import { OpenedPost } from "../components/OpenedPost.tsx"
import { useHeld } from "../hooks/useHeld.ts"
import { type CalendarSearch, DAYS_SHOWN, firstShown, weeksShown } from "../model/calendar.ts"

const FRAME = [
  "flex h-[calc(100dvh-env(safe-area-inset-top))] min-h-0 flex-col bg-bg",
  "max-md:h-[calc(100dvh-env(safe-area-inset-top)-3.5rem-env(safe-area-inset-bottom))]"
].join(" ")

const NONE: ReadonlyArray<never> = []
const CALENDAR_ART = <CalendarIcon />
const IGNORE = () => Promise.resolve()

// The shape the skeleton is measured from while the accounts and settings load.
const SAMPLE_DAY = new Date(2026, 0, 5)
const SAMPLE: ReadonlyArray<CalendarPost> = [9, 13, 18].map((hour, index) => ({
  id: String(index),
  accountId: "sample",
  at: new Date(2026, 0, 5 + index, hour).getTime(),
  state: "scheduled",
  text: "A post planned for the week",
  original: true
}))
const SAMPLE_ACCOUNTS = [{ id: "sample", handle: "account", color: "var(--color-icon)" }]

/** Why the server said no, in words: a suggestion that moved on is the usual one. */
const refusal = (exit: Exit.Exit<unknown, unknown>): string =>
  Exit.isFailure(exit) && Cause.squash(exit.cause) instanceof Conflict ?
    "It was posted, dismissed or expired meanwhile." :
    "Nothing changed. Try again in a moment."

/** The day it is now on the user's clock, as the calendar reads days. */
const todayIn = (timeZone: string): Date => {
  const now = new TZDate(Date.now(), timeZone)

  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/**
 * The calendar: the week (or 3 days, a day, a list) of the accounts shown, each in its colour, with the drafts waiting
 * for a time. Moves, drops from the tray and drops back on it show at once and roll back if refused. The period and
 * view live in the URL.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function CalendarScreen({
  search,
  onSearch
}: {
  readonly search: CalendarSearch
  readonly onSearch: (search: CalendarSearch) => void
}) {
  const accounts = useAtomValue(scopedAccountsAtom)
  const settings = useAtomValue(settingsAtom)
  const retryAccounts = useAtomRefresh(scopedAccountsAtom)
  const retrySettings = useAtomRefresh(settingsAtom)
  const retry = useCallback(() => {
    retryAccounts()
    retrySettings()
  }, [retryAccounts, retrySettings])

  if (AsyncResult.isFailure(accounts) || AsyncResult.isFailure(settings)) {
    return <CalendarProblem search={search} onSearch={onSearch} onRetry={retry} />
  }
  if (!AsyncResult.isSuccess(accounts) || !AsyncResult.isSuccess(settings)) {
    return (
      <Frame>
        <Skeleton className="min-h-0 flex-1 *:h-full" data={undefined} sample={SAMPLE} label="Loading the calendar">
          {(posts) => (
            <PostCalendar
              posts={posts}
              drafts={NONE}
              accounts={SAMPLE_ACCOUNTS}
              date={SAMPLE_DAY}
              view={search.view ?? "3day"}
              shortcuts={false}
              onMove={IGNORE}
              onSchedule={IGNORE}
              onUnschedule={IGNORE}
            />
          )}
        </Skeleton>
      </Frame>
    )
  }
  if (accounts.value.length === 0) {
    return (
      <Frame>
        <Empty
          className="m-auto"
          icon={CALENDAR_ART}
          title="No X accounts yet"
          actions={<CaptureSetup />}
          description="Your week fills in once an account is captured."
        />
      </Frame>
    )
  }

  return <Calendar accounts={accounts.value} settings={settings.value} search={search} onSearch={onSearch} />
}

function Calendar({
  accounts,
  settings,
  search,
  onSearch
}: {
  readonly accounts: ReadonlyArray<Account>
  readonly settings: Settings
  readonly search: CalendarSearch
  readonly onSearch: (search: CalendarSearch) => void
}) {
  const { quietHours, timeZone } = settings
  const { phone, view, date, onDateChange, onViewChange } = usePeriod(search, onSearch, timeZone)
  const first = format(firstShown(date, view), "yyyy-MM-dd")
  const weeks = weeksShown(parseISO(first), DAYS_SHOWN[view]).join(",")

  const state = useAtomValue(calendarAtom(weeks))
  const registry = useContext(RegistryContext)
  const retry = useCallback(() => {
    for (const atom of state.failed) registry.refresh(atom)
  }, [registry, state.failed])

  const held = useHeld<CalendarData>(state.data)
  const grids = useAtomValue(scopedBestTimesAtom)
  const shading = useCallback((accountId: string, at: number) => {
    const grid = grids.get(accountId)

    return grid === undefined ? 0 : activityAt(grid, at)
  }, [grids])
  const schedule = useIsolatedWrite(scheduleAtom)
  const unschedule = useIsolatedWrite(unscheduleAtom)

  // Each change resolves once the week read again holds it; a refusal says why and rejects, so the calendar rolls back
  const scheduleAt = useCallback(
    (id: string, at: number, failed: string) =>
      schedule({ id: SuggestionId.make(id), at }).then((exit) => {
        if (Exit.isFailure(exit)) {
          toast.error({ title: failed, description: refusal(exit) })
          throw new Error(failed)
        }

        return held((data) => data.posts.some((post) => post.id === id && post.at === at))
      }),
    [held, schedule]
  )
  const onMove = useCallback((id: string, at: number) => scheduleAt(id, at, "Couldn't move it"), [scheduleAt])
  const onSchedule = useCallback((id: string, at: number) => scheduleAt(id, at, "Couldn't schedule it"), [
    scheduleAt
  ])
  const onUnschedule = useCallback((id: string) =>
    unschedule(SuggestionId.make(id)).then((exit) => {
      if (Exit.isFailure(exit)) {
        toast.error({ title: "Couldn't unschedule it", description: refusal(exit) })
        throw new Error("Couldn't unschedule it")
      }

      return held((data) => data.drafts.some((draft: CalendarDraft) => draft.id === id))
    }), [held, unschedule])

  // The account is read when the post opens: the sheet stays open while the post moves off the days loaded
  const [opened, setOpened] = useState<{ readonly id: SuggestionId; readonly account: Account } | null>(null)
  const { posts } = state.data
  // Posted posts with no suggestion behind them have nothing to open
  const onOpen = useCallback((id: string) => {
    if (id.startsWith("posted:")) return
    const post = posts.find((candidate) => candidate.id === id)
    const account = accounts.find((candidate) => candidate.id === post?.accountId)
    if (account !== undefined) setOpened({ id: SuggestionId.make(id), account })
  }, [accounts, posts])
  const close = useCallback(() => setOpened(null), [])

  return (
    <Frame>
      {state.failed.length > 0 ?
        <LoadProblem className="mx-4 mt-2" onRetry={retry}>Couldn't load all of this week.</LoadProblem> :
        null}
      <PostCalendar
        className="min-h-0 flex-1"
        posts={state.data.posts}
        drafts={state.data.drafts}
        accounts={state.data.accounts}
        quietHours={quietHours}
        timeZone={timeZone}
        loading={state.loading}
        emptyLabel={view === "week" ? "Nothing planned this week" : "Nothing planned"}
        date={date}
        onDateChange={onDateChange}
        view={view}
        onViewChange={onViewChange}
        phone={phone}
        onMove={onMove}
        onSchedule={onSchedule}
        onUnschedule={onUnschedule}
        onOpen={onOpen}
        shading={shading}
        links={state.data.links}
      />
      <OpenedPost id={opened?.id ?? null} account={opened?.account} timeZone={timeZone} onClose={close} />
    </Frame>
  )
}

/** The period and view on screen, from the URL: a phone shows 3 days for a week. */
function usePeriod(
  search: CalendarSearch,
  onSearch: (search: CalendarSearch) => void,
  timeZone: string | undefined
) {
  const phone = useMediaQuery("(max-width: 639px)")
  const chosen = search.view ?? "3day"
  const view: CalendarView = phone && chosen === "week" ? "3day" : chosen
  const date = useMemo(
    () =>
      search.week !== undefined ? parseISO(search.week) : timeZone === undefined ? startOfToday() : todayIn(timeZone),
    [search.week, timeZone]
  )
  const onDateChange = useCallback((next: Date) => {
    onSearch({ ...search, week: format(next, "yyyy-MM-dd") })
  }, [onSearch, search])
  const onViewChange = useCallback((next: CalendarView) => {
    onSearch({ ...search, view: next })
  }, [onSearch, search])

  return { phone, view, date, onDateChange, onViewChange }
}

/**
 * The accounts or settings didn't load: the toolbar stays over an empty grid, so the period and view still change, and
 * the problem sits above it with a retry. Days are the browser's, as the user's time zone is unknown.
 */
function CalendarProblem({
  search,
  onSearch,
  onRetry
}: {
  readonly search: CalendarSearch
  readonly onSearch: (search: CalendarSearch) => void
  readonly onRetry: () => void
}) {
  const { phone, view, date, onDateChange, onViewChange } = usePeriod(search, onSearch, undefined)

  return (
    <Frame>
      <LoadProblem className="mx-4 mt-2" onRetry={onRetry}>Couldn't load your calendar.</LoadProblem>
      <PostCalendar
        className="min-h-0 flex-1"
        posts={NONE}
        drafts={NONE}
        accounts={NONE}
        date={date}
        onDateChange={onDateChange}
        view={view}
        onViewChange={onViewChange}
        phone={phone}
        onMove={IGNORE}
        onSchedule={IGNORE}
        onUnschedule={IGNORE}
      />
    </Frame>
  )
}

function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <section aria-labelledby="calendar-title" className={FRAME}>
      <h1 id="calendar-title" className="sr-only">Calendar</h1>
      {children}
    </section>
  )
}
