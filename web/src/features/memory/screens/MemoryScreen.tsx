/**
 * Settings, Memory: what tide knows about the owner and what it proposes.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { MemoryKind, MemoryScope } from "@envoyos/tide-domain/memory/Memory"
import { ChoiceSelect } from "@envoyos/tide-ui/choice-select"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { HistoryItem } from "@envoyos/tide-ui/tide/memory/history-item"
import { kindWords } from "@envoyos/tide-ui/tide/memory/memory-words"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo, useState } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { type MemoryFilters, memoryHistoryPages, memoryListPages } from "../../../atoms/memory.ts"
import { ListFooter } from "../../../components/ListFooter.tsx"
import { usePaged } from "../../../hooks/usePaged.ts"
import { AddMemory } from "../components/AddMemory.tsx"
import { MemoryItem } from "../components/MemoryItem.tsx"
import { type MemorySearch, withFilter } from "../model/filters.ts"
import { groupByScope } from "../model/groups.ts"

const NO_ACCOUNTS: ReadonlyArray<{ readonly id: AccountId; readonly handle: string }> = []

const SCOPES: Readonly<Record<MemoryScope, string>> = {
  you: "You",
  account: "Accounts",
  person: "People",
  post: "Posts"
}

const STATUSES = [["current", "Current"], ["proposed", "Proposed"], ["retired", "Retired"]] as const

const WHOSE = [["all", "Everyone"], ...MemoryScope.literals.map((scope) => [scope, SCOPES[scope]] as const)] as const
const KINDS = [
  ["all", "Every kind"],
  ...MemoryKind.literals.map((kind) => [kind, kindWords({ kind, field: null })] as const)
] as const

const accountChoices = (accounts: ReadonlyArray<{ readonly id: AccountId; readonly handle: string }>) =>
  [["all", "Every account"], ...accounts.map(({ handle, id }) => [id, `@${handle}`] as const)] as const

const LOADING = (
  <Skeleton loading label="Loading changes">
    <div className="grid gap-6 py-3">
      {[1, 2, 3].map((key) => (
        <div key={key} className="grid gap-2">
          <strong className="text-sm">Writing preferences</strong>
          <p className="text-[15px]">Keep replies specific and use a concrete example when answering a question.</p>
        </div>
      ))}
    </div>
  </Skeleton>
)

/** The box to add memory, for every account or the one chosen. */
function Add({ accounts }: { readonly accounts: ReadonlyArray<{ readonly id: AccountId; readonly handle: string }> }) {
  const [chosen, setChosen] = useState("all")
  const choices = useMemo(() => accountChoices(accounts), [accounts])
  const account = accounts.find(({ id }) => id === chosen)?.id

  return (
    <SettingsSection title="Add to memory" description="Your agent reads this before it writes.">
      <AddMemory account={account}>
        {accounts.length === 0 ?
          null :
          <ChoiceSelect label="Add for" value={account ?? "all"} choices={choices} onChange={setChosen} />}
      </AddMemory>
    </SettingsSection>
  )
}

function Filters({ search, accounts, onSearch }: {
  readonly search: MemorySearch
  readonly accounts: ReadonlyArray<{ readonly id: AccountId; readonly handle: string }>
  readonly onSearch: (search: MemorySearch) => void
}) {
  const pick = useCallback(
    (filter: keyof MemorySearch) => (value: string) => onSearch(withFilter(search, filter, value)),
    [onSearch, search]
  )
  const choices = useMemo(() => accountChoices(accounts), [accounts])
  const status = useCallback(
    (value: string | null) =>
      onSearch(withFilter(search, "status", value === "current" || value === null ? "all" : value)),
    [onSearch, search]
  )

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
      <SegmentedControl size="sm" value={search.status ?? "current"} onValueChange={status} aria-label="Status">
        {STATUSES.map(([value, label]) => (
          <SegmentedControlItem key={value} value={value}>{label}</SegmentedControlItem>
        ))}
      </SegmentedControl>
      <ChoiceSelect label="Whose" value={search.scope ?? "all"} choices={WHOSE} onChange={pick("scope")} />
      {accounts.length < 2 || (search.scope !== "account" && search.account === undefined) ?
        null :
        (
          <ChoiceSelect
            label="Account"
            value={search.account ?? "all"}
            choices={choices}
            onChange={pick("account")}
          />
        )}
      <ChoiceSelect label="Kind" value={search.kind ?? "all"} choices={KINDS} onChange={pick("kind")} />
    </div>
  )
}

function History({ account }: { readonly account: AccountId | undefined }) {
  const history = usePaged(memoryHistoryPages, account === undefined ? {} : { account })

  if (history.failed) return <LoadProblem onRetry={history.retry}>Couldn't load memory's history.</LoadProblem>
  if (history.items === undefined) return LOADING
  if (history.items.length === 0) return <p className="py-3 text-[14px] text-fg-muted">No changes yet.</p>

  return (
    <div className="flex flex-col">
      {history.items.map((change) => (
        <HistoryItem
          key={change.event.id}
          event={change.event}
          entryText={change.text}
        />
      ))}
      <ListFooter list={history} loading={LOADING} problem="Couldn't load older changes." />
    </div>
  )
}

/**
 * Shows Settings, Memory: a box to add to it, what tide knows and what it proposes. Filters by status, whose, account and kind; then the
 * proposals, the entries grouped by scope (You, each account, People, Posts), and every change, newest first. The
 * filters live in `search`, and `onSearch` writes them back.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function MemoryScreen({ search, onSearch }: {
  readonly search: MemorySearch
  readonly onSearch: (search: MemorySearch) => void
}) {
  const accountsResult = useAtomValue(accountsAtom)
  const accounts = AsyncResult.isSuccess(accountsResult) ? accountsResult.value : NO_ACCOUNTS

  const filters = useMemo((): MemoryFilters => ({
    ...(search.scope === undefined ? {} : { scope: search.scope }),
    ...(search.account === undefined ? {} : { account: search.account }),
    ...(search.kind === undefined ? {} : { kind: search.kind }),
    ...(search.status === undefined ? {} : { status: [search.status] })
  }), [search])

  const entries = usePaged(memoryListPages, filters)
  const items = entries.items
  const proposals = items?.filter((entry) => entry.status === "proposed" || entry.retireProposal !== null) ?? []
  const settled = items?.filter((entry) => !proposals.includes(entry)) ?? []
  const groups = groupByScope(settled, accounts)

  return (
    <>
      <Add accounts={accounts} />
      <Filters search={search} accounts={accounts} onSearch={onSearch} />
      {entries.failed
        ? <LoadProblem onRetry={entries.retry}>Couldn't load memory.</LoadProblem>
        : items === undefined
        ? LOADING
        : null}
      {proposals.length === 0 ?
        null :
        (
          <SettingsSection
            title="Proposed"
            description="Only accepted suggestions enter memory."
          >
            {proposals.map((entry) => <MemoryItem key={entry.id} entry={entry} />)}
          </SettingsSection>
        )}
      {items !== undefined && settled.length === 0 && proposals.length === 0 ?
        (
          <p className="text-[14px] leading-5 text-fg-muted">
            No memories here yet.
          </p>
        ) :
        null}
      {groups.map((group) => (
        <SettingsSection key={group.key} title={group.label}>
          {group.entries.map((entry) => <MemoryItem key={entry.id} entry={entry} />)}
        </SettingsSection>
      ))}
      {items === undefined
        ? null
        : <ListFooter list={entries} loading={LOADING} problem="Couldn't load more memory." />}
      {items !== undefined && (
        <SettingsSection title="History">
          <History account={search.account} />
        </SettingsSection>
      )}
    </>
  )
}
