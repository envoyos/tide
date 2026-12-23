import { useCallback, useMemo, useRef, useState } from "react"

import { useHaptics } from "../../haptics.tsx"
import type { CalendarDraft, CalendarPost } from "./model.ts"
import { type Pending, pendingId, withPending } from "./pending.ts"

const bump = (counts: ReadonlyMap<string, number>, id: string) => new Map(counts).set(id, (counts.get(id) ?? 0) + 1)

/**
 * Optimistic changes: each shows at once, then stays until its promise settles. A refused one is rolled back, and the
 * post it was about shakes (`refused` counts refusals per id); a confirmed one settles (`settled`). Changes to the same
 * id commit one after another.
 */
export function usePendingChanges(posts: ReadonlyArray<CalendarPost>, drafts: ReadonlyArray<CalendarDraft>) {
  const [pending, setPending] = useState<ReadonlyMap<string, Pending>>(new Map())
  const [settled, setSettled] = useState<ReadonlyMap<string, number>>(new Map())
  const [refused, setRefused] = useState<ReadonlyMap<string, number>>(new Map())
  // `run` reads the pending change it folds into synchronously, before React applies the last update
  const latest = useRef<ReadonlyMap<string, Pending>>(pending)
  // The last commit per id: the next change to that id waits for it, so the owner sees them in order
  const queue = useRef(new Map<string, Promise<void>>())
  const haptic = useHaptics()

  const shown = useMemo(() => withPending(posts, drafts, pending.values()), [posts, drafts, pending])

  const update = useCallback((next: ReadonlyMap<string, Pending>) => {
    latest.current = next
    setPending(next)
  }, [])

  const run = useCallback((change: Pending, commit: () => Promise<void>) => {
    const id = pendingId(change)
    const previous = latest.current.get(id)
    // A draft whose schedule is still pending is not in `posts` yet, so a move on its own would draw nothing
    const folded: Pending = change.kind === "move" && previous?.kind === "schedule" ?
      { kind: "schedule", draft: previous.draft, at: change.at } :
      change
    update(new Map(latest.current).set(id, folded))
    if (folded.kind !== "unschedule") setSettled((counts) => bump(counts, id))

    // Only the latest change to an id clears it: an older one settling late leaves the newer in place
    const clear = () => {
      if (latest.current.get(id) !== folded) return
      const next = new Map(latest.current)
      next.delete(id)
      update(next)
    }
    const done = (queue.current.get(id) ?? Promise.resolve()).then(commit).then(clear, () => {
      clear()
      haptic("error")
      setRefused((counts) => bump(counts, id))
    })
    queue.current.set(id, done)
    void done.then(() => {
      if (queue.current.get(id) === done) queue.current.delete(id)
    })
  }, [haptic, update])

  return { shown, settled, refused, run }
}
