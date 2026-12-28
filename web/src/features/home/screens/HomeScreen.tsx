/**
 * The Home page: what to review, who waits for a reply, what is scheduled next and how each account grows.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { UPCOMING } from "@envoyos/tide-domain/api/SuggestionsApi"
import { Empty } from "@envoyos/tide-ui/empty"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { UsersIcon } from "@envoyos/tide-ui/icons"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import * as AsyncResult from "effect/reactivity/AsyncResult"

import { accountOverviewsAtom, accountsAtom, scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { scopedWaitingAtom, waitingKey } from "../../../atoms/waiting.ts"
import { CaptureSetup } from "../../../components/CaptureSetup.tsx"
import { Page } from "../../../components/layout/Page.tsx"
import { useAccountRefs } from "../../../hooks/useAccountRef.ts"
import { useNow } from "../../../hooks/useNow.ts"
import { scopedSummariesAtom } from "../atoms/home.ts"
import { AccountsGlance } from "../components/AccountsGlance.tsx"
import { ComingUp } from "../components/ComingUp.tsx"
import { HomeSection } from "../components/HomeSection.tsx"
import { ReviewNext } from "../components/ReviewNext.tsx"
import { WaitingRow } from "../components/WaitingRow.tsx"
import { inOrder } from "../model/home.ts"

const WAITING = 5
const COLUMNS =
  "grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-x-8 gap-y-7 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_380px]"
const COLUMN = "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-7"

const users = <UsersIcon />
const loadingDate = (
  <Skeleton loading>
    <span>Wednesday, September 16</span>
  </Skeleton>
)
const loadingRows = (label: string, rows: number) => (
  <Skeleton loading label={label}>
    <ItemGroup>
      {Array.from({ length: rows }, (_, key) => (
        <Item
          key={key}
          media={<span className="size-9 rounded-full bg-bg-3" />}
          title="Display name"
          description="Which permissions did you set for the first payment?"
        />
      ))}
    </ItemGroup>
  </Skeleton>
)
const LOADING = (
  <div className={COLUMNS}>
    <div className={COLUMN}>
      {loadingRows("Loading suggestions", 2)}
      {loadingRows("Loading conversations", WAITING)}
    </div>
    <div className={COLUMN}>
      {loadingRows("Loading scheduled posts", 3)}
      {loadingRows("Loading accounts", 2)}
    </div>
  </div>
)

const Nothing = ({ children }: { readonly children: string }) => (
  <p className="rounded-xl bg-field px-4 py-5 text-[15px] leading-5 text-fg-muted">{children}</p>
)

/**
 * Home. Dates follow the owner's time zone and refresh every 30 seconds. Shows a skeleton
 * while accounts or settings load, a retryable problem when either fails, and the capture setup until the
 * extension adds a first account.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function HomeScreen() {
  const accounts = useAtomValue(scopedAccountsAtom)
  const settings = useAtomValue(settingsAtom)
  const retryAccounts = useAtomRefresh(accountsAtom)
  const retrySettings = useAtomRefresh(settingsAtom)
  const now = useNow(30_000)
  const format = useFormat()

  return (
    <Page
      title="Home"
      sub={AsyncResult.isSuccess(settings)
        ? format.date(now, { weekday: true, width: "long" })
        : AsyncResult.isFailure(settings)
        ? undefined
        : loadingDate}
    >
      {AsyncResult.isFailure(accounts) || AsyncResult.isFailure(settings) ?
        AsyncResult.isFailure(accounts) ?
          <LoadProblem onRetry={retryAccounts}>Couldn't load your accounts.</LoadProblem> :
          <LoadProblem onRetry={retrySettings}>Couldn't load your settings.</LoadProblem> :
        !AsyncResult.isSuccess(accounts) || !AsyncResult.isSuccess(settings) ?
        LOADING :
        accounts.value.length === 0 ?
        (
          <Empty
            icon={users}
            title="No X accounts yet"
            actions={<CaptureSetup />}
            description="Connect the extension, then open X. Your account shows up here."
          />
        ) :
        <Overview now={now} accounts={accounts.value} />}
    </Page>
  )
}

function Overview({ accounts, now }: { readonly accounts: ReadonlyArray<Account>; readonly now: number }) {
  const refs = useAccountRefs(accounts)
  const overviews = useAtomValue(accountOverviewsAtom)
  const waiting = useAtomValue(scopedWaitingAtom)
  const summaries = useAtomValue(scopedSummariesAtom)
  const retryOverviews = useAtomRefresh(accountOverviewsAtom)
  const retryWaiting = useAtomRefresh(scopedWaitingAtom)
  const retrySummaries = useAtomRefresh(scopedSummariesAtom)

  const summary = AsyncResult.isSuccess(summaries) ? [...summaries.value.values()] : undefined
  const next = summary && inOrder(summary.flatMap((each) => each.next ?? []), "priority")
  const upcoming = summary?.flatMap((each) => each.upcoming).flatMap((item) => {
    const at = item.scheduledAt?.epochMilliseconds

    return at === undefined || at < now ? [] : [{ item, at }]
  }).toSorted((a, b) => a.at - b.at).slice(0, UPCOMING)

  return (
    <div className={COLUMNS}>
      <div className={COLUMN}>
        <HomeSection
          title="To review"
          count={summary?.reduce((sum, each) => sum + each.review, 0)}
          more="All suggestions"
          to="/suggestions"
        >
          {AsyncResult.isFailure(summaries) ?
            <LoadProblem onRetry={retrySummaries}>Couldn't load your suggestions.</LoadProblem> :
            next === undefined ?
            loadingRows("Loading suggestions", accounts.length) :
            next.length === 0 ?
            <Nothing>Nothing to review.</Nothing> :
            <ReviewNext suggestions={next} accounts={refs} />}
        </HomeSection>
        <HomeSection
          title="Waiting for a reply"
          count={AsyncResult.isSuccess(waiting) ? waiting.value.length : undefined}
          more="All people"
          to="/people"
        >
          {AsyncResult.isFailure(waiting) ?
            <LoadProblem onRetry={retryWaiting}>Couldn't load conversations.</LoadProblem> :
            !AsyncResult.isSuccess(waiting) ?
            loadingRows("Loading conversations", WAITING) :
            waiting.value.length === 0 ?
            <Nothing>No one is waiting.</Nothing> :
            (
              <ItemGroup>
                {waiting.value.slice(0, WAITING).map((entry) => (
                  <WaitingRow
                    key={waitingKey(entry)}
                    entry={entry}
                    to={accounts.length > 1 ? refs.get(entry.accountId)!.handle : null}
                    now={now}
                  />
                ))}
              </ItemGroup>
            )}
        </HomeSection>
      </div>
      <div className={COLUMN}>
        <HomeSection title="Coming up" more="Calendar" to="/calendar">
          {AsyncResult.isFailure(summaries) ?
            <LoadProblem onRetry={retrySummaries}>Couldn't load scheduled posts.</LoadProblem> :
            upcoming === undefined ?
            loadingRows("Loading scheduled posts", 3) :
            upcoming.length === 0 ?
            <Nothing>Nothing scheduled.</Nothing> :
            <ComingUp posts={upcoming} accounts={refs} now={now} />}
        </HomeSection>
        <HomeSection title="Followers" more="Growth" to="/growth">
          {AsyncResult.isFailure(overviews) ?
            <LoadProblem onRetry={retryOverviews}>Couldn't load your followers.</LoadProblem> :
            (
              <AccountsGlance
                accounts={accounts}
                refs={refs}
                overviews={AsyncResult.isSuccess(overviews) ? overviews.value : undefined}
              />
            )}
        </HomeSection>
      </div>
    </div>
  )
}
