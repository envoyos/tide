/**
 * The app's router: the generated route tree, with in-place screens for failures and missing pages.
 * @stability unstable
 * @since 0.0.1
 */
import { createRouter, type RouterHistory } from "@tanstack/react-router"

import { ErrorScreen, NotFoundScreen } from "./features/shell/screens/RouteProblem.tsx"
import type { RouteContext } from "./lib/preload.ts"
import { routeTree } from "./routeTree.gen.ts"

/**
 * Builds the router for the session that owns `context`'s registry, on `history` when given, else on the browser's
 * history.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export function getRouter(context: RouteContext, history?: RouterHistory) {
  return createRouter({
    routeTree,
    context,
    ...(history === undefined ? {} : { history }),
    scrollRestoration: true,
    defaultPreload: "intent",
    // A screen that fails or finds nothing says so in its own place: the frame around it stays.
    defaultErrorComponent: ErrorScreen,
    defaultNotFoundComponent: NotFoundScreen
  })
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
