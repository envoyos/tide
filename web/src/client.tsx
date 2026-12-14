import { initializeTheme } from "@envoyos/tide-ui/theme"
import { RouterProvider } from "@tanstack/react-router"
import { Effect } from "effect"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { Access } from "./components/Access.tsx"
import { bind } from "./lib/atomRegistry.ts"
import { appName, readIdentity } from "./lib/identity.ts"
import { restoreRoute } from "./lib/returnRoute.ts"
import { Preferences } from "./providers/Preferences.tsx"

initializeTheme("account")
const root = createRoot(document.getElementById("root")!)

const mount = Effect.fn("Tide.mount")(function*(principal: string, csrf: string, revision: string) {
  const { getRouter } = yield* Effect.tryPromise(() => import("./router.tsx"))
  const Boundary = bind(principal, csrf, revision)
  const router = getRouter()

  // TanStack Router owns the title after the authenticated app mounts.
  document.head.querySelector("title")?.remove()

  root.render(
    <StrictMode>
      <Boundary denied={<Access />}>
        <Preferences>
          <RouterProvider router={router} />
        </Preferences>
      </Boundary>
    </StrictMode>
  )
})

const start = Effect.gen(function*() {
  if (import.meta.env.DEV) {
    const { previewScenario } = yield* Effect.tryPromise(() => import("./preview/activation.ts"))
    const scenario = previewScenario()

    if (scenario) {
      const { install } = yield* Effect.tryPromise(() => import("./preview/install.ts"))
      install(scenario)

      return yield* mount("preview", "", scenario)
    }

    if (location.hostname === "localhost") return root.render(<Access />)
  }

  const session = yield* readIdentity
  if (typeof session === "string") return root.render(<Access reason={session} />)

  yield* restoreRoute
  yield* mount(session.actor.id, session.csrf, session.installation + ":" + session.revision)
})

// The static title names the Home page; until the router owns it, the tab names the app, as Access does.
document.title = appName
root.render(<main role="status" className="grid min-h-dvh place-content-center">Opening {appName}…</main>)
Effect.runFork(start.pipe(Effect.catch(() => Effect.sync(() => root.render(<Access reason="unavailable" />)))))
