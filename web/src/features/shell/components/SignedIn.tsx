/**
 * The gate that renders the app only for a signed-in user.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { SignedIn as SignedInUser } from "@envoyos/tide-domain/api/AuthApi"
import { Button } from "@envoyos/tide-ui/button"
import { Spinner } from "@envoyos/tide-ui/spinner"
import { type ReactNode, useCallback } from "react"

import { currentUserAtom } from "../../../atoms/session.ts"
import { deferred } from "../../../components/Deferred.tsx"
import { loginUrl } from "../../../lib/api/origins.ts"
import { leaveSession } from "../../../lib/atomRegistry.ts"
import { keepHeldDones } from "../../../lib/heldDones.ts"
import { appName } from "../../../lib/identity.ts"
import { rememberRoute } from "../../../lib/returnRoute.ts"
import { sessionView } from "../model/sessionView.ts"

// Only a session that ended, or never began, shows these pages; Home never waits for their motion.
const Standalone = deferred(() =>
  import("../../../components/layout/Standalone.tsx").then((module) => module.Standalone)
)

/**
 * Renders its children for the signed-in user. A visitor never signed in here gets a sign-in page and comes back to the
 * same route after. A session that ends while the app is open says so and offers to sign in again, which loads the app
 * afresh with nothing of this session in memory but the Dones still waiting out their Undo, sent once signed in. An app
 * older than the server asks for a reload.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function SignedIn({ children }: { readonly children: (signedIn: SignedInUser) => ReactNode }) {
  const view = sessionView(useAtomValue(currentUserAtom))
  const retry = useAtomRefresh(currentUserAtom)

  const signInAgain = useCallback(() => {
    rememberRoute()
    keepHeldDones(Date.now())
    leaveSession(loginUrl)
  }, [])
  const reload = useCallback(() => window.location.reload(), [])

  switch (view._tag) {
    case "signedIn":
      return children(view.signedIn)
    case "loading":
      // The spinner waits a moment before it shows, so a quick answer never flashes it.
      return (
        <div className="grid min-h-dvh place-items-center" aria-busy="true">
          <Spinner
            size={20}
            label={`Loading ${appName}`}
            className="animate-[fade-in_200ms_400ms_both] motion-reduce:animate-none"
          />
        </div>
      )
    case "signIn":
      return (
        <Standalone title={`Sign in to ${appName}`}>
          <Button size="lg" shape="pill" block onClick={signInAgain}>Sign in</Button>
        </Standalone>
      )
    case "signedOut":
      return (
        <Standalone title="You were signed out">
          <Button size="lg" shape="pill" block onClick={signInAgain}>Sign in again</Button>
        </Standalone>
      )
    case "outdated":
      return (
        <Standalone title={`${appName} was updated`} lead="Reload to get the new version.">
          <Button size="lg" shape="pill" block onClick={reload}>Reload</Button>
        </Standalone>
      )
    case "unreachable":
      return (
        <Standalone title={`Can't reach ${appName}`} lead="Check your connection, then try again.">
          <Button size="lg" shape="pill" variant="secondary" block onClick={retry}>Try again</Button>
        </Standalone>
      )
  }
}
