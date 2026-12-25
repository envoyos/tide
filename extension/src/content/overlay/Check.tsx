import { useAtom } from "@effect/atom-react/Hooks"
import type { DraftNote } from "@envoyos/tide-domain/api/AskApi"
import { Button } from "@envoyos/tide-ui/button"
import { CheckNotes } from "@envoyos/tide-ui/tide/overlay/check-notes"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import { useCallback, useState } from "react"
import { checkDraft } from "./DraftCheck.ts"
import { problemOf } from "./Problem.ts"

export function Check({ button }: { readonly button: Element }) {
  const [checkAtom] = useState(() => Atom.fn(checkDraft))
  const [result, run] = useAtom(checkAtom)
  const [dismissed, setDismissed] = useState<ReadonlySet<DraftNote>>(new Set())
  const busy = result.waiting
  const checked = busy ? null : Option.getOrNull(AsyncResult.value(result))
  const problem = problemOf(result)
  const status = problem ?? checked?.status
  const notes = problem === null ? (checked?.notes ?? []).filter((note) => !dismissed.has(note)) : []
  const dismiss = (index: number) => setDismissed(new Set([...dismissed, ...notes.slice(index, index + 1)]))
  const clear = useCallback(() => run(Atom.Reset), [run])
  const check = useCallback(() => run(button), [button, run])
  return (
    <div className="relative mr-2">
      <Button size="sm" variant="outline" onClick={check} disabled={busy}>
        {busy ? "Checking…" : "Check with tide"}
      </Button>
      <div className="absolute top-full right-0 z-50 mt-2 w-[min(300px,80vw)]" aria-live="polite">
        {status && (
          <button
            type="button"
            className="w-full rounded-xl bg-bg p-3 text-left text-sm text-fg shadow-menu"
            onClick={clear}
          >
            {status}
          </button>
        )}
        <CheckNotes notes={notes} onDismiss={dismiss} />
      </div>
    </div>
  )
}
