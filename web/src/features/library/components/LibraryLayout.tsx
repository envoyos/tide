/**
 * The library's frame: the tabs between every post and the saved ones.
 * @stability unstable
 * @since 0.0.1
 */
import { BookmarkIcon, LibraryIcon } from "@envoyos/tide-ui/icons"
import { cn } from "@envoyos/tide-ui/lib/cn"
import { Link } from "@tanstack/react-router"
import type { ReactNode } from "react"

import { PAGE_WIDTH } from "../../../components/layout/Page.tsx"

const ITEM = cn(
  "inline-flex h-11 flex-1 items-center justify-center gap-2 border-b-2 border-transparent text-[15px] font-medium text-fg-muted",
  "hover:text-fg focus-ring aria-[current=page]:border-fg aria-[current=page]:font-bold aria-[current=page]:text-fg [&_svg]:size-4"
)
const EXACT = { exact: true, includeSearch: false } as const

/**
 * The library's two lists: every post, and the ones the user saved.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function LibraryLayout({ children }: { readonly children: ReactNode }) {
  return (
    <div className={cn(PAGE_WIDTH.column, "flex flex-1 flex-col pb-28 md:pb-12")}>
      <h1 className="px-4 pt-4 pb-2 text-xl font-bold tracking-tight">Library</h1>
      <nav aria-label="Library" className="flex items-center border-b border-divider">
        <Link to="/library" activeOptions={EXACT} className={ITEM}>
          <LibraryIcon aria-hidden="true" />
          All posts
        </Link>
        <Link to="/library/saved" className={ITEM}>
          <BookmarkIcon aria-hidden="true" />
          Saved
        </Link>
      </nav>
      {children}
    </div>
  )
}
