import { type RefObject, useEffect, useState } from "react"

/**
 * Whether the table in `root` owns the page's shortcuts: only while focus is inside it, and the innermost table when
 * one holds another. Hover never turns them on: a letter key would reach a table the user never chose (WCAG 2.1.4),
 * and with two tables on a screen, the one under the pointer and the one with focus would both move.
 */
export function useTableFocus(root: RefObject<HTMLElement | null>): boolean {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const element = root.current
    if (!element) {
      return undefined
    }
    const update = () => setActive(document.activeElement?.closest("[data-shortcut-table]") === element)
    update()
    document.addEventListener("focusin", update)
    document.addEventListener("focusout", update)
    return () => {
      document.removeEventListener("focusin", update)
      document.removeEventListener("focusout", update)
    }
  }, [root])

  return active
}
