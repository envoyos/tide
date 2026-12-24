/**
 * The entry point of the signed-in app. It reads who opened it, seeds and binds the grant's registry, and mounts the
 * router, the trial or the access screen. It holds the startup path's one `Effect.runFork`.
 * @stability unstable
 * @since 0.0.1
 */
import { Preferences as PreferencesSchema } from "@envoyos/tide-domain/users/Preferences"
import { initializeTheme } from "@envoyos/tide-ui/theme"
import { RouterProvider } from "@tanstack/react-router"
import { Effect, Option, Schema } from "effect"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { accountScopeAtom } from "./atoms/accounts.ts"
import { Access } from "./components/Access.tsx"
import { bind, browserRegistry, discardGrant } from "./lib/atomRegistry.ts"
import { watchGrant } from "./lib/grantWatch.ts"
import { scopeDones } from "./lib/heldDones.ts"
import { appName, readIdentity } from "./lib/identity.ts"
import { seed } from "./lib/launch.ts"
import { restoreRoute } from "./lib/returnRoute.ts"
import { Preferences } from "./providers/Preferences.tsx"

const decodePreferences = Schema.decodeUnknownOption(PreferencesSchema)

initializeTheme("account")

const container = document.getElementById("root")!
const root = createRoot(container)

const routerCode = Effect.tryPromise(() => import("./router.tsx"))

const mount = Effect.fn("Tide.mount")(
  function*(
    principal: string,
    csrf: string,
    revision: string,
    { getRouter }: Effect.Success<typeof routerCode>,
    session?: Exclude<Effect.Success<ReturnType<typeof readIdentity>>, string>
  ) {
    const Boundary = bind(principal, csrf, revision)

    if (session) {
      seed(browserRegistry, {
        current: session.summary.current,
        ...(session.summary.accounts ? { accounts: session.summary.accounts } : {}),
        ...(session.summary.settings ? { settings: session.summary.settings } : {}),
        // A bootstrap the server wrote holds only values that fit; anything else is read again from Tide.
        ...Option.match(decodePreferences(session.display.values), {
          onNone: () => ({}),
          onSome: (preferences) => ({ preferences })
        })
      })
      browserRegistry.set(accountScopeAtom, session.summary.selected)
    }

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
  }
)

const start = Effect.fn("Tide.start")(function*(url: string, pending?: Promise<Response | null>) {
  if (import.meta.env.DEV) {
    const { previewScenario } = yield* Effect.tryPromise(() => import("./preview/activation.ts"))
    const scenario = previewScenario()

    if (scenario) {
      const { install } = yield* Effect.tryPromise(() => import("./preview/install.ts"))
      install(scenario)

      // A made-up CSRF token: the mock ignores it, and the Review dialog shows only with one.
      return yield* mount("preview", "preview", scenario, yield* routerCode)
    }

    if (location.hostname === "localhost") return root.render(<Access />)
  }

  const [session, code] = yield* Effect.all([readIdentity(url, pending), routerCode], { concurrency: 2 })

  if (typeof session === "string") {
    if (session !== "guest" && session !== "signedOut") return root.render(<Access reason={session} />)

    const response = yield* Effect.tryPromise((signal) => fetch("/trial/workspace", {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      cache: "no-store",
      credentials: "same-origin",
      redirect: "error"
    }))

    if (!response.ok) {
      const reason = response.status === 401 ? "signedOut" : response.status === 403 ? "guest" : "unavailable"
      return root.render(<Access reason={reason} />)
    }

    const { openTrial, TrialBoundary } = yield* Effect.tryPromise(() =>
      import("./features/trial/screens/TrialBoundary.tsx")
    )
    const trial = yield* openTrial(response)

    scopeDones()
    yield* restoreRoute()
    history.replaceState(null, "", "/")
    document.title = "Tide trial"

    return root.render(<TrialBoundary initial={trial} close={(reason) => root.render(<Access reason={reason} />)} />)
  }

  // Held Dones belong to the owner, so a new release still sends them.
  scopeDones([session.installation, session.actor.id].join(":"))
  yield* restoreRoute([session.installation, session.actor.id, session.revision].join(":"))
  yield* mount(session.actor.id, session.csrf, session.installation + ":" + session.revision, code, session)

  watchGrant(readIdentity(url), session, {
    end: (reason) => {
      discardGrant()
      document.title = appName
      history.replaceState(null, "", "/")
      root.render(<Access reason={reason} />)
    },
    reload: () => {
      discardGrant()
      location.replace("/")
    }
  })
})

// The static title names the Home page; until the router owns it, the tab names the app, as Access does.
document.title = appName

/**
 * Starts the app for the bootstrap `url`, reusing the early `pending` response when there is one. Any failure on the
 * way shows the access screen as unavailable. Call it once per document.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function openWorkspace(url: string, pending?: Promise<Response | null>) {
  Effect.runFork(
    start(url, pending).pipe(Effect.catch(() => Effect.sync(() => root.render(<Access reason="unavailable" />))))
  )
}
