/**
 * Autosave for one settings field.
 * @stability unstable
 * @since 0.0.1
 */
import { toast } from "@envoyos/tide-ui/toast"
import { useForm, useStore } from "@tanstack/react-form"
import { useCallback, useEffect, useRef, useState } from "react"

const FAILED = "Couldn’t save this change."

/**
 * Holds a field's edit and saves it `delay` milliseconds after the last change, or at once on blur and unmount. Saves
 * run one at a time, and only the latest edit's result shows. Once the field is left and its saves are done, a newer
 * `saved` replaces the edit, so a change made elsewhere shows. `save` resolves to an error to show or null; a save that
 * throws counts as failed, and a failure after unmount shows as a toast.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useAutosave<A>(saved: A, save: (value: A) => Promise<string | null>, delay = 650) {
  const [draft, setDraft] = useState<{ value: A } | null>(null)
  const form = useForm({ defaultValues: draft ?? { value: saved } })
  const value = useStore(form.store, (state) => state.values.value)
  const [problem, setProblem] = useState<string | null>(null)
  const pending = useRef<(() => Promise<void>) | null>(null)
  const queue = useRef(Promise.resolve())
  const timer = useRef<number | undefined>(undefined)
  const revision = useRef(0)
  const mounted = useRef(true)
  // From the first edit until the field is left: a change from the server then waits, so typing is never replaced.
  const editing = useRef(false)
  const saving = useRef(0)

  const send = useCallback(() => {
    window.clearTimeout(timer.current)
    const next = pending.current
    if (!next) return

    pending.current = null
    saving.current += 1
    queue.current = queue.current.then(next).finally(() => {
      saving.current -= 1
    })
  }, [])

  const flush = useCallback(() => {
    editing.current = false
    send()
  }, [send])

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
      flush()
    }
  }, [flush])

  useEffect(() => {
    if (editing.current || pending.current || saving.current > 0) return

    setDraft(null)
    form.reset({ value: saved })
  }, [form, saved])

  const change = useCallback((next: A) => {
    editing.current = true
    setDraft({ value: next })
    form.reset({ value: next })
    const version = ++revision.current
    setProblem(null)

    pending.current = () =>
      // A save that throws is a failed save: the queue goes on, and the field says so.
      Promise.resolve().then(() => save(next)).catch(() => FAILED).then((error) => {
        if (version !== revision.current) return

        if (!mounted.current) {
          if (error) toast.error({ title: error })
          return
        }

        setProblem(error)
      })

    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(send, delay)
  }, [delay, send, form, save])

  const retry = useCallback(() => {
    change(value)
    flush()
  }, [change, flush, value])

  return { value, change, flush, problem, retry }
}
