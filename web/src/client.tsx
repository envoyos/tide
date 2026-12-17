import { initializeTheme } from "@envoyos/tide-ui/theme"
import { RouterProvider } from "@tanstack/react-router"
import { Effect } from "effect"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { accountScopeAtom } from "./atoms/accounts.ts"
import { Access } from "./components/Access.tsx"
import { bind, browserRegistry, discardGrant } from "./lib/atomRegistry.ts"
import { scopeDones } from "./lib/heldDones.ts"
import { appName, readIdentity } from "./lib/identity.ts"
import { seed } from "./lib/launch.ts"
import { restoreRoute } from "./lib/returnRoute.ts"
import { Preferences } from "./providers/Preferences.tsx"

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
        preferences: session.display.values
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

function watchGrant(url: string, session: Exclude<Effect.Success<ReturnType<typeof readIdentity>>, string>) {
  const controller = new AbortController()
  const check = Effect.gen(function*() {
    const next = yield* readIdentity(url).pipe(Effect.catch(() => Effect.succeed("unavailable" as const)))
    if (controller.signal.aborted) return
    if (next === "unavailable" && !document.body.hidden) return
    if (typeof next === "string") {
      controller.abort()
      scopeDones()
      discardGrant()
      document.title = appName
      history.replaceState(null, "", "/")
      root.render(<Access reason={next} />)
    } else if (
      next.actor.id !== session.actor.id || next.installation !== session.installation ||
      next.revision !== session.revision || next.csrf !== session.csrf
    ) {
      controller.abort()
      scopeDones()
      discardGrant()
      location.replace("/")
      return
    }
    document.body.hidden = !controller.signal.aborted && document.hidden
  })
  const options = { signal: controller.signal }
  let checking = false
  const revalidate = () => {
    if (checking || document.hidden) return
    checking = true
    Effect.runFork(check.pipe(Effect.ensuring(Effect.sync(() => {
      checking = false
    }))))
  }
  window.addEventListener("online", revalidate, options)
  window.addEventListener("focus", revalidate, options)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) document.body.hidden = true
    else revalidate()
  }, options)
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) document.body.hidden = true
  }, options)
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) revalidate()
  }, options)
}

const start = Effect.fn("Tide.start")(function*(url: string, pending?: Promise<Response | null>) {
  if (import.meta.env.DEV) {
    const { previewScenario } = yield* Effect.tryPromise(() => import("./preview/activation.ts"))
    const scenario = previewScenario()

    if (scenario) {
      const { install } = yield* Effect.tryPromise(() => import("./preview/install.ts"))
      install(scenario)

      return yield* mount("preview", "", scenario, yield* routerCode)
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
    const { openTrial, TrialBoundary } = yield* Effect.tryPromise(() => import("./features/trial/Session.tsx"))
    const trial = yield* openTrial(response)
    scopeDones()
    yield* restoreRoute()
    history.replaceState(null, "", "/")
    document.title = "Tide · Trial"
    return root.render(<TrialBoundary initial={trial} close={(reason) => root.render(<Access reason={reason} />)} />)
  }

  const scope = [session.installation, session.actor.id, session.revision].join(":")
  scopeDones(scope)
  yield* restoreRoute(scope)
  yield* mount(session.actor.id, session.csrf, session.installation + ":" + session.revision, code, session)
  watchGrant(url, session)
})

// The static title names the Home page; until the router owns it, the tab names the app, as Access does.
document.title = appName
export function openWorkspace(url: string, pending?: Promise<Response | null>) {
  Effect.runFork(
    start(url, pending).pipe(Effect.catch(() => Effect.sync(() => root.render(<Access reason="unavailable" />))))
  )
}
