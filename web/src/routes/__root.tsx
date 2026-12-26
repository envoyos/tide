/**
 * The root route: page metadata, haptics, skeletons and the toast region around every page.
 * @stability unstable
 * @since 0.0.1
 */
import { HapticsProvider } from "@envoyos/tide-ui/haptics"
import { SkeletonProvider } from "@envoyos/tide-ui/skeleton"
import { createRootRouteWithContext, HeadContent, Outlet, useRouterState } from "@tanstack/react-router"
import { useEffect } from "react"

import { idle } from "../components/Deferred.tsx"
import { StandaloneError } from "../features/shell/screens/RouteProblem.tsx"
import { describeRoute } from "../lib/documentHead.ts"
import type { RouteContext } from "../lib/preload.ts"

// Toasts queue from the start and show once the region loads.
const Toaster = idle(() => import("@envoyos/tide-ui/toaster").then((module) => module.Toaster))

/**
 * The root of every page. It describes the page for social previews on each navigation and loads the toast region once
 * the browser is idle; toasts raised before then wait. Outside the signed-in frame, an error gets a page of its own;
 * inside it, the router's default keeps the frame.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createRootRouteWithContext<RouteContext>()({
  component: RootComponent,
  errorComponent: StandaloneError
})

function RootComponent() {
  const path = useRouterState({ select: (state) => state.location.pathname })
  useEffect(() => describeRoute(path), [path])

  return (
    <HapticsProvider>
      <HeadContent />
      <SkeletonProvider>
        <Outlet />
      </SkeletonProvider>
      <Toaster />
    </HapticsProvider>
  )
}
