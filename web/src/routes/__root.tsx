import { HapticsProvider } from "@envoyos/tide-ui/haptics"
import { SkeletonProvider } from "@envoyos/tide-ui/skeleton"
import { createRootRoute, HeadContent, Outlet, useRouterState } from "@tanstack/react-router"

import { useEffect } from "react"
import { idle } from "../components/Deferred.tsx"
import { StandaloneError } from "../features/shell/screens/RouteProblem.tsx"
import { describeRoute } from "../lib/documentHead.ts"

// Toasts queue from the start and show once the region loads.
const Toaster = idle(() => import("@envoyos/tide-ui/toaster").then((module) => module.Toaster))

// Outside the frame, an error gets a page of its own; inside it, the router's default keeps the frame.
export const Route = createRootRoute({ component: RootComponent, errorComponent: StandaloneError })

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
