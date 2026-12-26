/**
 * The frame and the two widths every screen sits in.
 * @stability unstable
 * @since 0.0.1
 */
import { cn } from "@envoyos/tide-ui/lib/cn"
import type { ReactNode } from "react"

/**
 * The two widths a screen takes, centred beside the sidebar between hairlines, so moving from screen to screen keeps
 * the content's edges in one of two places: `column` for one stream, like X's timeline, and `wide` for a screen with an
 * aside or a table.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const PAGE_WIDTH = {
  column: "mx-auto w-full min-w-0 max-w-[720px] border-divider md:border-x",
  wide: "mx-auto w-full min-w-0 max-w-[1080px] border-divider md:border-x"
} as const

function PageHeader({ title, sub, actions, className }: {
  readonly title: string
  readonly sub: ReactNode
  readonly actions: ReactNode
  readonly className?: string
}) {
  return (
    <header className={cn("flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-2", className)}>
      <div className="grid min-w-0">
        <h1 className="truncate text-[21px] leading-7 font-bold tracking-[-0.02em] text-fg">{title}</h1>
        {sub === undefined ?
          null :
          <div className="truncate text-[14px] leading-5 text-fg-muted">{sub}</div>}
      </div>
      {actions === undefined ? null : <div className="flex max-w-full flex-wrap items-center gap-1.5">{actions}</div>}
    </header>
  )
}

/**
 * Frames a screen: its title, the line under it and its action, then the content, at one of the `PAGE_WIDTH`s or
 * filling its parent.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Page({
  title,
  sub,
  actions,
  width = "wide",
  children
}: {
  readonly title: string
  /** Under the title: a breadcrumb, or the one number that matters as a line ("9 waiting"). */
  readonly sub?: ReactNode
  /** The screen's own action, at the title's end. */
  readonly actions?: ReactNode
  /** One of the `PAGE_WIDTH`s, or `fill` for the whole space it is given, without hairlines. */
  readonly width?: keyof typeof PAGE_WIDTH | "fill"
  readonly children: ReactNode
}) {
  return (
    <div
      className={cn(
        "grid w-full min-w-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-5 px-4 pt-4 pb-28 md:pb-12",
        width === "fill" ? null : PAGE_WIDTH[width],
        width === "column" ? "pt-0" : "md:px-6 md:pt-5 xl:px-8"
      )}
    >
      <PageHeader title={title} sub={sub} actions={actions} {...(width === "column" ? { className: "pt-4" } : {})} />
      {children}
    </div>
  )
}
