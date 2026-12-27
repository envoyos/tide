/**
 * The Activity screen: what one account did on X, as the extension saw it, in five views.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import type { ActivityKind } from "@envoyos/tide-domain/activity/Activity"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { Empty } from "@envoyos/tide-ui/empty"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { MousePointerIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@envoyos/tide-ui/tabs"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo } from "react"

import { scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { AccountPicker } from "../../../components/AccountPicker.tsx"
import { CaptureSetup } from "../../../components/CaptureSetup.tsx"
import { Page } from "../../../components/layout/Page.tsx"
import { useNow } from "../../../hooks/useNow.ts"
import { sessionPages } from "../atoms/activity.ts"
import { KindFilters, ReadingFilters } from "../components/ActivityFilters.tsx"
import { LinksView } from "../components/LinksView.tsx"
import { ReadingView } from "../components/ReadingView.tsx"
import { RecentSessions } from "../components/RecentSessions.tsx"
import { SearchesView } from "../components/SearchesView.tsx"
import { TimelineView } from "../components/TimelineView.tsx"
import { VideosView } from "../components/VideosView.tsx"
import { type ActivitySearch, type ActivityView, type Dwell, toggledKind, VIEWS, withSearch } from "../model/search.ts"

const CURSOR = <MousePointerIcon />
// Shaped as the tabs are, so the five fit a phone's width.
const SAMPLE_TABS = (
  <div className="flex h-11">
    {VIEWS.map(([view, label]) => (
      <span key={view} className="h-5 min-w-0 flex-auto self-center px-1 text-center max-sm:text-[12px]">{label}</span>
    ))}
  </div>
)

const VIEW_TABS = (
  <TabsList aria-label="Views" className="w-full border-b border-divider">
    {VIEWS.map(([value, label]) => (
      <TabsTab className="min-w-0 flex-auto px-1 max-sm:text-[12px]" key={value} value={value}>{label}</TabsTab>
    ))}
  </TabsList>
)

/** When the account was last on X, from its latest session: "Last on X 2 hours ago". */
function LastSeen({ account }: { readonly account: AccountId }) {
  const sessions = useAtomValue(sessionPages.page(account))
  const now = useNow(60_000)
  const format = useFormat()
  const latest = AsyncResult.isSuccess(sessions) ? sessions.value.items[0] : undefined

  return latest === undefined ?
    " " :
    `Last on X ${format.ago(latest.endedAt.epochMilliseconds, now)}`
}

function ActivityBody({
  accounts,
  search,
  onSearch
}: {
  readonly accounts: ReadonlyArray<Account>
  readonly search: ActivitySearch
  readonly onSearch: (search: ActivitySearch) => void
}) {
  // A filter for an account no longer shown (scoped in the sidebar since) falls back to the first shown.
  const account = accounts.find((each) => each.id === search.account)?.id ?? accounts[0]!.id
  const view = search.view ?? "timeline"
  const lastSeen = useMemo(() => <LastSeen account={account} />, [account])
  const change = useCallback(
    (next: Parameters<typeof withSearch>[1]) => onSearch(withSearch(search, next)),
    [onSearch, search]
  )
  const pickAccount = useCallback((next: AccountId) => change({ account: next }), [change])
  const pickView = useCallback((next: unknown) => change({ view: next as ActivityView }), [change])
  const toggleKind = useCallback((kind: ActivityKind) => change({ kinds: toggledKind(search.kinds, kind) }), [
    change,
    search.kinds
  ])
  const everything = useCallback(() => change({ kinds: undefined }), [change])
  const setDwell = useCallback((dwell: Dwell) => change({ dwell }), [change])
  const setUnengaged = useCallback((unengaged: boolean) => change({ unengaged }), [change])

  const picker = useMemo(
    () => (
      <AccountPicker
        accounts={accounts}
        picked={account}
        onPick={pickAccount}
        className="max-w-full flex-nowrap overflow-x-auto py-1 scroll-fade-x [scrollbar-width:none]"
      />
    ),
    [accounts, account, pickAccount]
  )

  return (
    <Page title="Activity" sub={lastSeen} actions={picker}>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-6">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-4">
          <RecentSessions account={account} />
        </div>
        <Tabs className="min-w-0 lg:col-start-1 lg:row-start-1" value={view} onValueChange={pickView}>
          {VIEW_TABS}
          {VIEWS.map(([value]) => (
            <TabsPanel key={value} value={value} className="flex min-w-0 flex-col gap-3">
              {value !== view ? null : value === "timeline" ?
                (
                  <>
                    <KindFilters onClear={everything} kinds={search.kinds} onKind={toggleKind} />
                    <TimelineView
                      account={account}
                      kinds={search.kinds}
                      onShowEverything={everything}
                    />
                  </>
                ) :
                value === "reading" ?
                (
                  <>
                    <ReadingFilters
                      dwell={search.dwell ?? 2}
                      unengaged={search.unengaged === true}
                      onDwell={setDwell}
                      onUnengaged={setUnengaged}
                    />
                    <ReadingView account={account} dwell={search.dwell ?? 2} unengaged={search.unengaged === true} />
                  </>
                ) :
                value === "links" ?
                <LinksView account={account} /> :
                value === "videos" ?
                <VideosView account={account} /> :
                <SearchesView account={account} />}
            </TabsPanel>
          ))}
        </Tabs>
      </div>
    </Page>
  )
}

/**
 * Activity: what one of the user's accounts did on X, as the extension saw it: the timeline by session, the reading
 * list, links opened, videos watched and searches made, each from the URL's search params.
 */
function ActivityContent({
  search,
  onSearch
}: {
  readonly search: ActivitySearch
  readonly onSearch: (search: ActivitySearch) => void
}) {
  const accounts = useAtomValue(scopedAccountsAtom)
  const settings = useAtomValue(settingsAtom)
  const retryAccounts = useAtomRefresh(scopedAccountsAtom)
  const retrySettings = useAtomRefresh(settingsAtom)
  const pickView = useCallback((next: unknown) => onSearch(withSearch(search, { view: next as ActivityView })), [
    onSearch,
    search
  ])

  // The views stay in reach, and the problem sits where the view would.
  if (AsyncResult.isFailure(accounts) || AsyncResult.isFailure(settings)) {
    return (
      <Page title="Activity">
        <Tabs className="min-w-0 gap-3" value={search.view ?? "timeline"} onValueChange={pickView}>
          {VIEW_TABS}
          <LoadProblem onRetry={AsyncResult.isFailure(accounts) ? retryAccounts : retrySettings}>
            Couldn't load your activity.
          </LoadProblem>
        </Tabs>
      </Page>
    )
  }
  if (!AsyncResult.isSuccess(accounts) || !AsyncResult.isSuccess(settings)) {
    return (
      <Page title="Activity" sub={" "}>
        <Skeleton loading label="Loading your activity">{SAMPLE_TABS}</Skeleton>
      </Page>
    )
  }
  if (accounts.value.length === 0) {
    return (
      <Page title="Activity">
        <Empty
          icon={CURSOR}
          title="No X accounts yet"
          actions={<CaptureSetup />}
          description="Pair the extension, then visit X while signed in to add an account."
        />
      </Page>
    )
  }
  // The owner's zone is loaded by now, so the timeline's days and times read on it.
  return <ActivityBody accounts={accounts.value} search={search} onSearch={onSearch} />
}

/**
 * Shows the Activity screen for the URL's search params. With no accounts yet it says how to add one; otherwise it
 * waits for the owner's settings, so every day and time reads in their zone.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ActivityScreen(props: Parameters<typeof ActivityContent>[0]) {
  return <ActivityContent {...props} />
}
