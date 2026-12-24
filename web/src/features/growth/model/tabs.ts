/**
 * Growth's tabs and the tab a path belongs to.
 * @stability unstable
 * @since 0.0.1
 */
/**
 * Growth's tabs, in order; each is a route under `/growth`.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const GROWTH_TABS = [
  { to: "/growth", label: "Overview" },
  { to: "/growth/posts", label: "Posts" },
  { to: "/growth/audience", label: "Audience" },
  { to: "/growth/what-works", label: "What works" },
  { to: "/growth/experiments", label: "Experiments" },
  { to: "/growth/health", label: "Health" },
  { to: "/growth/niche", label: "Niche" }
] as const

/**
 * The route of one of Growth's tabs.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type GrowthTab = (typeof GROWTH_TABS)[number]["to"]

/**
 * The tab a path belongs to: the post page belongs to Posts. `undefined` outside Growth.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const tabOf = (pathname: string): GrowthTab | undefined => {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  return GROWTH_TABS.find(({ to }) => to === path)?.to ??
    GROWTH_TABS.find(({ to }) => to !== "/growth" && path.startsWith(`${to}/`))?.to
}
