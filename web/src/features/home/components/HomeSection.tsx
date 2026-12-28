/**
 * A titled part of Home.
 * @stability unstable
 * @since 0.1.0
 */
import { ChevronRightIcon } from "@envoyos/tide-ui/icons"
import { Link } from "@tanstack/react-router"
import type { ReactNode } from "react"

/**
 * Shows one of Home's lists under its title, with how many it stands for and the way to the screen that holds them all.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function HomeSection({ title, count, more, to, children }: {
  readonly title: string
  /** Everything the full screen holds, not only what is listed here; left out while unknown or none. */
  readonly count?: number | undefined
  /** The link's words. */
  readonly more: string
  readonly to: "/suggestions" | "/people" | "/calendar" | "/growth"
  readonly children: ReactNode
}) {
  return (
    <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="flex items-baseline gap-2 text-[17px] font-bold">
          {title} {count ? <span className="text-[15px] font-medium text-fg-muted tabular">{count}</span> : null}
        </h2>
        <Link
          to={to}
          className="-me-2 inline-flex min-h-9 items-center gap-0.5 rounded-full ps-3 pe-2 text-[14px] font-medium text-fg-muted hover:bg-hover hover:text-fg focus-ring"
        >
          {more}
          <ChevronRightIcon aria-hidden="true" className="size-4" />
        </Link>
      </div>
      {children}
    </section>
  )
}
