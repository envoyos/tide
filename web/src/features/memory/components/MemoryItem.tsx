/**
 * One memory entry with what the owner can do to it, as every list of memory shows it.
 * @stability unstable
 * @since 0.1.0
 */
import type { MemoryData, MemoryEntry } from "@envoyos/tide-domain/memory/Memory"
import { MemoryRow } from "@envoyos/tide-ui/tide/memory/memory-row"
import { ProposalRow } from "@envoyos/tide-ui/tide/memory/proposal-row"
import { useCallback } from "react"

import { useMemoryMove } from "../../../hooks/useMemoryMove.ts"

/**
 * Shows `entry`: a proposal with Accept, Edit and Reject, an active entry with Edit and Retire, a retired one with
 * Restore.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function MemoryItem({ entry }: { readonly entry: MemoryEntry }) {
  const run = useMemoryMove()

  const edit = useCallback(
    (text: string, data?: MemoryData) =>
      run(
        { _tag: "Update", id: entry.id, changes: data === undefined ? { text } : { text, data } },
        "Couldn't save it"
      ),
    [entry.id, run]
  )
  const retire = useCallback(() => run({ _tag: "Retire", id: entry.id }, "Couldn't retire it"), [entry.id, run])
  const restore = useCallback(() => run({ _tag: "Restore", id: entry.id }, "Couldn't bring it back"), [entry.id, run])
  const accept = useCallback(() => run({ _tag: "Accept", id: entry.id }, "Couldn't accept it"), [entry.id, run])
  const reject = useCallback(
    (why?: string) =>
      run({ _tag: "Reject", id: entry.id, ...(why === undefined ? {} : { why }) }, "Couldn't turn it down"),
    [entry.id, run]
  )
  const editThenAccept = useCallback(
    (text: string) => edit(text).then((saved) => saved && accept()),
    [accept, edit]
  )

  if (entry.status === "proposed" || entry.retireProposal !== null) {
    return <ProposalRow entry={entry} onAccept={accept} onEdit={editThenAccept} onReject={reject} />
  }

  return entry.status === "retired" ?
    <MemoryRow entry={entry} onRestore={restore} /> :
    <MemoryRow entry={entry} onEdit={edit} onRetire={retire} />
}
