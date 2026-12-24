import { createRouter, type RouterHistory } from "@tanstack/react-router"

import { ErrorScreen, NotFoundScreen } from "./features/shell/screens/RouteProblem.tsx"
import { routeTree } from "./routeTree.gen.ts"

export function getRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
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
