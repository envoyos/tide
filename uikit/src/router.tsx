import { createHashHistory, createRootRoute, createRoute, createRouter, notFound } from "@tanstack/react-router"

import { PageFrame } from "./docs/page-frame.tsx"
import { findPage } from "./registry.ts"
import { Home } from "./shell/home.tsx"
import { NotFound } from "./shell/not-found.tsx"
import { Shell } from "./shell/shell.tsx"

// The root's not-found renders in the shell's outlet, so the sidebar stays.
const rootRoute = createRootRoute({ component: Shell, notFoundComponent: NotFound })

const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Home })

const pageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "$section/$slug",
  loader: ({ params }) => {
    const page = findPage(params.section, params.slug)
    if (!page) {
      throw notFound()
    }
    return { section: page.section, slug: page.slug }
  },
  component: function PageRoute() {
    const { section, slug } = pageRoute.useLoaderData()
    const page = findPage(section, slug)
    return page ? <PageFrame page={page} /> : null
  }
})

/** The artifact build is served from a sub-path with no rewrites, so it routes on the hash. */
const history = import.meta.env.MODE === "artifact" ? createHashHistory() : undefined

export const router = createRouter({
  routeTree: rootRoute.addChildren([homeRoute, pageRoute]),
  ...(history ? { history } : {}),
  defaultPreload: "intent",
  scrollRestoration: true
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
