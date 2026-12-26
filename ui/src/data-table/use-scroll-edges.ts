import { type RefObject, useEffect, useState } from "react"

/** Tracks which sides of `scroller` have hidden columns, so it can fade those edges. */
export function useScrollEdges(scroller: RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ start: false, end: false })

  useEffect(() => {
    const element = scroller.current
    if (!element) {
      return undefined
    }
    const measure = () => {
      const start = element.scrollLeft > 1
      const end = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
      setEdges((current) => (current.start === start && current.end === end ? current : { start, end }))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    // The table itself widens when columns are shown again.
    if (element.firstElementChild) {
      observer.observe(element.firstElementChild)
    }
    element.addEventListener("scroll", measure, { passive: true })
    return () => {
      observer.disconnect()
      element.removeEventListener("scroll", measure)
    }
  }, [scroller])

  return edges
}
