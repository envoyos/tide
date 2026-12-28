/**
 * An account's memory on its settings page: what is saved for it and a box to add more.
 * @stability unstable
 * @since 0.1.0
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { Link } from "@tanstack/react-router"
import { useMemo } from "react"

import { memoryListPages } from "../../../atoms/memory.ts"
import { ListFooter } from "../../../components/ListFooter.tsx"
import { usePaged } from "../../../hooks/usePaged.ts"
import { AddMemory } from "./AddMemory.tsx"
import { MemoryItem } from "./MemoryItem.tsx"

const EVERY_ACCOUNT = (
  <>
    What your agent reads before it writes for this account. Add what holds for every account in{" "}
    <Link
      to="/settings/memory"
      className="rounded-xs font-medium text-accent-700 focus-ring hover:underline dark:text-accent"
    >
      Memory
    </Link>.
  </>
)

/**
 * Shows what is saved for `account` apart from its brief, which has its own fields, each entry editable in place, under
 * a box to add more.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function AccountMemory({ account }: { readonly account: AccountId }) {
  const filters = useMemo(() => ({ scope: "account", account }) as const, [account])
  const entries = usePaged(memoryListPages, filters)
  const shown = entries.items?.filter((entry) => entry.kind !== "brief") ?? []

  return (
    <SettingsSection title="Memory" description={EVERY_ACCOUNT}>
      <div className="grid gap-2 pt-1">
        <AddMemory account={account} />
        {entries.failed ? <LoadProblem onRetry={entries.retry}>Couldn't load memory.</LoadProblem> : null}
        <div className="flex flex-col">{shown.map((entry) => <MemoryItem key={entry.id} entry={entry} />)}</div>
        {entries.items === undefined ?
          null :
          <ListFooter list={entries} loading={null} problem="Couldn't load more memory." />}
      </div>
    </SettingsSection>
  )
}
