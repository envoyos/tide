import { useReducedMotion } from "motion/react"
import { type RefObject, useEffect, useRef } from "react"

/**
 * Keeps a tab row's selected tab in view: a row that scrolls sideways on a phone centres it on load, and again,
 * smoothly unless motion is reduced, each time `selected` changes.
 */
export function useSelectedTabInView(list: RefObject<HTMLElement | null>, selected: unknown) {
  const reduced = useReducedMotion() ?? false
  const shown = useRef(false)

  useEffect(() => {
    const row = list.current
    const tab = row?.querySelector("[aria-selected='true']")
    if (!row || !tab) return

    // Scrolls the row alone: `scrollIntoView` would scroll the page under the sticky row too.
    const rowBox = row.getBoundingClientRect()
    const box = tab.getBoundingClientRect()
    row.scrollTo({
      left: row.scrollLeft + box.left - rowBox.left - (rowBox.width - box.width) / 2,
      behavior: shown.current && !reduced ? "smooth" : "instant"
    })

    shown.current = true
  }, [list, reduced, selected])
}
