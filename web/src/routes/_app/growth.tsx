/**
 * The Growth layout: the heading and tabs shared by every Growth page.
 * @stability unstable
 * @since 0.0.1
 */
import { cn } from "@envoyos/tide-ui/lib/cn"
import { createFileRoute, Outlet } from "@tanstack/react-router"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"

import { PAGE_WIDTH } from "../../components/layout/Page.tsx"
import { GrowthTabs } from "../../features/growth/components/GrowthTabs.tsx"
import { PostsSearch } from "../../features/growth/model/search.ts"

/**
 * Lays out every Growth tab. It reads only the account from the search, so the choice carries across tabs; each tab
 * decodes its own params. An account that doesn't decode is dropped.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/growth")({
  // Only the account is read here, to keep it across tabs; each tab decodes its own params.
  validateSearch: (search: Record<string, unknown>): PostsSearch =>
    Option.getOrElse(Schema.decodeUnknownOption(PostsSearch)({ account: search["account"] }), () => ({})),
  component: GrowthLayout
})

function GrowthLayout() {
  const { account } = Route.useSearch()

  return (
    <div
      className={cn(
        PAGE_WIDTH.wide,
        "grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 pb-24 md:px-5 md:pb-10"
      )}
    >
      <h1 className="pt-4 text-xl font-bold">Growth</h1>
      <GrowthTabs account={account} />
      <Outlet />
    </div>
  )
}
