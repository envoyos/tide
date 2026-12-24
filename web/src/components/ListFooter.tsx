/**
 * The footer that loads a paged list's next page.
 * @stability unstable
 * @since 0.0.1
 */
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { type ReactNode, useEffect } from "react"
import { useIntersectionObserver } from "usehooks-ts"

import type { Paged } from "../hooks/usePaged.ts"

/**
 * Ends a paged list: it asks for the next page as it nears the screen (and again while it stays near, until the screen
 * is full), shows `loading` while a page loads, and a way to try again when one fails.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ListFooter({
  list,
  loading,
  problem
}: {
  readonly list: Pick<Paged<unknown>, "more" | "loadMore" | "retry">
  /** What stands in for the next page while it loads: a row or two of skeleton. */
  readonly loading: ReactNode
  /** What failed: "Couldn't load older activity." */
  readonly problem: string
}) {
  const { ref, isIntersecting } = useIntersectionObserver({ rootMargin: "800px 0px" })
  const { more, loadMore } = list

  useEffect(() => {
    if (isIntersecting && more === "idle") loadMore()
  }, [isIntersecting, loadMore, more])

  return (
    <div ref={ref} aria-busy={more === "loading"} className="flex flex-col gap-3">
      {more === "loading" ? loading : null}
      {more === "failed" ? <LoadProblem onRetry={list.retry}>{problem}</LoadProblem> : null}
    </div>
  )
}
