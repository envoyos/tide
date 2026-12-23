import { HapticsProvider } from "@envoyos/tide-ui/haptics"
import { SkeletonProvider } from "@envoyos/tide-ui/skeleton"
import { createRootRoute, HeadContent, Outlet, useRouterState } from "@tanstack/react-router"

import { useEffect } from "react"
import { idle } from "../components/Deferred.tsx"
import { describeRoute } from "../lib/documentHead.ts"

// Toasts queue from the start and show once the region loads.
const Toaster = idle(async () => (await import("@envoyos/tide-ui/toaster")).Toaster)

export const Route = createRootRoute({ component: RootComponent })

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
