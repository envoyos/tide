/**
 * The Settings Memory page: what Tide remembers, filtered.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"
import { useCallback } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { memoryListPages, memoryQuery } from "../../../atoms/memory.ts"
import { type MemorySearch, memorySearchOf } from "../../../features/memory/model/filters.ts"
import { MemoryScreen } from "../../../features/memory/screens/MemoryScreen.tsx"
import { pageTitle } from "../../../lib/documentHead.ts"
import { pageKey } from "../../../lib/paging.ts"
import { preload } from "../../../lib/preload.ts"

const CURRENT = {}

/**
 * Validates the memory filters, and loads the accounts and the first page of current memory before showing. A filter
 * change replaces the history entry, so Back leaves Memory.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/memory")({
  validateSearch: memorySearchOf,
  head: () => ({ meta: [{ title: pageTitle("Memory") }] }),
  loader: ({ context }) => preload(context, [accountsAtom, memoryListPages.page(pageKey(memoryQuery(CURRENT), ""))]),
  component: MemoryRoute
})

// Filters replace the history entry, so Back leaves Memory rather than stepping through them.
function MemoryRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const change = useCallback((next: MemorySearch) => void navigate({ search: next, replace: true }), [navigate])

  return <MemoryScreen search={search} onSearch={change} />
}
