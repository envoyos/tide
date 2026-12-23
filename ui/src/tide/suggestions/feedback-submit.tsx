import { useCallback, useRef, useState } from "react"

import { cn } from "../../lib/cn.ts"

/**
 * How a feedback dialog (a note, a skip, a time, an edit) hands over what was entered: `true` once it is done, `false`
 * when it failed and the caller has said why (a toast). A rejection is a failure too, which the dialog reports itself.
 * On any failure the dialog stays open with the input kept, and its submit can be pressed again.
 */
export type Submit<A> = (value: A) => boolean | PromiseLike<boolean>

/**
 * One submit at a time through `onSubmit`, then `onDone` once it succeeds. `failed` holds while the last try was
 * rejected, until the next one starts.
 */
export function useSubmit<A>(onSubmit: Submit<A>, onDone?: () => void) {
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)
  // A second press, or ⌘↩, before React renders `submitting` must not send twice.
  const busy = useRef(false)

  const submit = useCallback(async (value: A) => {
    if (busy.current) return
    busy.current = true
    setSubmitting(true)
    setFailed(false)
    const done = await Promise.resolve(onSubmit(value)).then(
      (result) => result,
      () => {
        setFailed(true)
        return false
      }
    )
    busy.current = false
    setSubmitting(false)
    if (done) onDone?.()
  }, [onDone, onSubmit])

  return { submitting, failed, submit }
}

/** What a feedback dialog says under its fields when a submit was rejected; nothing otherwise. */
export function SubmitProblem({ failed, className }: { readonly failed: boolean; readonly className?: string }) {
  if (!failed) return null
  return (
    <p role="alert" className={cn("text-[13px] leading-[18px] font-medium text-danger-fg", className)}>
      That didn't go through. Try again.
    </p>
  )
}
