/**
 * The entry point of the signed-in app. It reads who opened it, opens their session with what the server already sent, and
 * mounts the router, the trial or the access screen. It holds the startup path's one `Effect.runFork`.
 * @stability unstable
 * @since 0.0.1
 */
import { Preferences as PreferencesSchema } from "@envoyos/tide-domain/users/Preferences"
import { initializeTheme } from "@envoyos/tide-ui/theme"
import { RouterProvider } from "@tanstack/react-router"
import { Effect, Option, Schema } from "effect"
import { StrictMode } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"

import { accountScopeAtom } from "./atoms/accounts.ts"
import { Access } from "./components/Access.tsx"
import { watchGrant } from "./lib/session/grantWatch.ts"
import { forgetKeptDones } from "./lib/session/heldDones.ts"
import { appName, readIdentity } from "./lib/session/identity.ts"
import { seed } from "./lib/session/launch.ts"
import { restoreRoute } from "./lib/session/returnRoute.ts"
import { openSession, type Owner, routeScope } from "./lib/session/session.ts"
import { Preferences } from "./providers/Preferences.tsx"

type SignedIn = Exclude<Effect.Success<ReturnType<typeof readIdentity>>, string>

const decodePreferences = Schema.decodeUnknownOption(PreferencesSchema)

initializeTheme("account")

const container = document.getElementById("root")!
const root = createRoot(container)

const routerCode = Effect.tryPromise(() => import("./router.tsx"))

const mount = Effect.fn("Tide.mount")(
  function*(
    owner: Owner,
    { getRouter }: Effect.Success<typeof routerCode>,
    signedIn?: SignedIn
  ) {
    const session = openSession(owner)
    const { Boundary, registry } = session

    if (signedIn) {
      seed(registry, {
        current: signedIn.summary.current,
        ...(signedIn.summary.accounts ? { accounts: signedIn.summary.accounts } : {}),
        ...(signedIn.summary.settings ? { settings: signedIn.summary.settings } : {}),
        // A bootstrap the server wrote holds only values that fit; anything else is read again from Tide.
        ...Option.match(decodePreferences(signedIn.display.values), {
          onNone: () => ({}),
          onSome: (preferences) => ({ preferences })
        })
      })
      registry.set(accountScopeAtom, signedIn.summary.selected)
    }

    const router = getRouter({ registry })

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

    return session
  }
)

const start = Effect.fn("Tide.start")(function*(url: string, pending?: Promise<Response | null>) {
  if (import.meta.env.DEV) {
    const { previewScenario } = yield* Effect.tryPromise(() => import("@envoyos/tide-preview/activation"))
    const scenario = previewScenario()

    if (scenario) {
      const { SETTINGS_SECTIONS } = yield* Effect.tryPromise(() => import("./features/settings/model/sections.ts"))
      const { install } = yield* Effect.tryPromise(() => import("@envoyos/tide-preview/install"))
      install(scenario, SETTINGS_SECTIONS.map(({ label, to }) => ({ label, path: to })))

      // A made-up CSRF token: the mock ignores it.
      yield* mount(
        { installation: "preview", actor: "preview", csrf: "preview", revision: scenario },
        yield* routerCode
      )
      return
    }

    if (location.hostname === "localhost") return root.render(<Access />)
  }

  const [signedIn, code] = yield* Effect.all([readIdentity(url, pending), routerCode], { concurrency: 2 })

  if (typeof signedIn === "string") {
    if (signedIn !== "guest" && signedIn !== "signedOut") return root.render(<Access reason={signedIn} />)

    // Only a tester's page downloads the trial.
    const { openTrial } = yield* Effect.tryPromise(() => import("./features/trial/api/trial.ts"))
    const trial = yield* openTrial.pipe(
      Effect.catchTags({
        TrialSignedOut: () => Effect.succeed("signedOut" as const),
        TrialEnded: () => Effect.succeed("guest" as const)
      })
    )
    if (typeof trial === "string") return root.render(<Access reason={trial} />)

    const { TrialBoundary } = yield* Effect.tryPromise(() => import("./features/trial/screens/TrialBoundary.tsx"))

    // Nobody signed in here can send the last owner's Dones or return to their page.
    forgetKeptDones()
    yield* restoreRoute()
    history.replaceState(null, "", "/")
    document.title = "Tide trial"

    return root.render(<TrialBoundary initial={trial} close={(reason) => root.render(<Access reason={reason} />)} />)
  }

  const owner: Owner = {
    installation: signedIn.installation,
    actor: signedIn.actor.id,
    revision: signedIn.revision,
    csrf: signedIn.csrf
  }
  yield* restoreRoute(routeScope(owner))
  const session = yield* mount(owner, code, signedIn)

  const watch = watchGrant(readIdentity(url), signedIn, session, {
    end: (reason) => {
      // The tab shows again as soon as this returns, and never with the last owner's screen. The router goes with it, or
      // it would follow the address to Home.
      flushSync(() => root.render(<Access reason={reason} />))
      document.title = appName
      history.replaceState(null, "", "/")
    },
    reload: () => location.replace("/")
  })

  // Runs on after the app has opened, for as long as the page does.
  yield* Effect.forkDetach(watch)
})

// The static title names the Home page; until the router owns it, the tab names the app, as Access does.
document.title = appName

/**
 * Starts the app for the bootstrap `url`, reusing the early `pending` response when there is one. Anything that goes
 * wrong on the way is logged and shows the access screen as unavailable. Call it once per document.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function openWorkspace(url: string, pending?: Promise<Response | null>) {
  Effect.runFork(
    start(url, pending).pipe(
      Effect.tapCause((cause) => Effect.logError("Tide couldn’t open", cause)),
      Effect.catchCause(() => Effect.sync(() => root.render(<Access reason="unavailable" />)))
    )
  )
}
