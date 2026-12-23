import { useCallback, useEffect, useRef, useState } from "react"

import { toast } from "@envoyos/tide-ui/toast"

/**
 * Copies text for a demo and resolves to whether it landed, so the caller confirms only a real copy. On failure it shows
 * an error toast itself. The clipboard is missing on plain http, and rejects when permission or an embedding iframe
 * denies it, as in the artifact build.
 */
export function copyText(text: string): Promise<boolean> {
  return Promise.resolve()
    .then(() => navigator.clipboard.writeText(text))
    .then(
      () => true,
      () => {
        toast.error("Couldn't copy", { description: "Select the text and copy it by hand." })
        return false
      }
    )
}

/**
 * A "Copied" flag for a copy button. Each copy restarts one reset timer, so rapid presses keep "Copied" up until the
 * last one settles, and the timer stops when the button unmounts.
 */
export function useCopied(ms: number): readonly [copied: boolean, copy: (text: string) => Promise<boolean>] {
  const [copied, setCopied] = useState(false)
  const reset = useRef(0)

  useEffect(() => () => window.clearTimeout(reset.current), [])

  const copy = useCallback(async (text: string) => {
    if (!(await copyText(text))) return false
    setCopied(true)
    window.clearTimeout(reset.current)
    reset.current = window.setTimeout(() => setCopied(false), ms)
    return true
  }, [ms])

  return [copied, copy]
}
