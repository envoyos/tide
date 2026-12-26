/**
 * One signed-in owner's session in this tab, and everything the browser remembers of it: the registry with its atoms,
 * the Dones still in their Undo time and the route to come back to. Closing it clears them all.
 * @stability unstable
 * @since 0.1.0
 */
import { createRuntime } from "@envoyos/react/Runtime"
import * as Atom from "effect/reactivity/Atom"

import { apiConnectionAtom } from "../api/client.ts"
import { apiOrigin } from "../api/origins.ts"
import { holdDones } from "./heldDones.ts"
import { rememberRoute } from "./returnRoute.ts"

/**
 * Whose session it is. `revision` is the grant's.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface Owner {
  readonly installation: string
  readonly actor: string
  readonly revision: string
  readonly csrf: string
}

/**
 * An open session. `close` drops everything it holds. When the same owner is coming back, by signing in or reloading,
 * the route and the unsent Dones wait for them in this tab's storage.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface Session {
  readonly registry: ReturnType<typeof createRuntime>["registry"]
  readonly Boundary: ReturnType<typeof createRuntime>["Boundary"]
  readonly close: (options: { readonly sameOwner: boolean }) => void
}

/**
 * The session its registry belongs to. `null` in a registry no session made.
 * @stability unstable
 * @category atoms
 * @since 0.1.0
 */
export const sessionAtom = Atom.make<(Session & { readonly owner: Owner }) | null>(null).pipe(Atom.keepAlive)

// A new release still sends the last one's Dones, but its pages may have moved: only the route names the revision.
const donesScope = (owner: Owner) => [owner.installation, owner.actor].join(":")

/**
 * The scope of an owner's remembered route.
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const routeScope = (owner: Owner) => [owner.installation, owner.actor, owner.revision].join(":")

/**
 * The Dones this session holds. They go with the registry: one not sent by then never is.
 * @stability unstable
 * @category atoms
 * @since 0.1.0
 */
export const heldDonesAtom = Atom.make((get) => {
  const session = get(sessionAtom)
  const dones = holdDones(session === null ? null : donesScope(session.owner))
  get.addFinalizer(dones.discard)

  return dones
}).pipe(Atom.keepAlive)

/**
 * Opens a session for `owner`: a fresh runtime and registry, with the API connection set.
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const openSession = (owner: Owner): Session => {
  const { Boundary, registry, revoke } = createRuntime({
    app: "tide",
    principal: owner.actor,
    grantRevision: owner.installation + ":" + owner.revision
  })

  let open = true

  const session: Session = {
    registry,
    Boundary,
    close: ({ sameOwner }) => {
      // The page can live on a moment after it closes its session, and see it end again.
      if (!open) return
      open = false

      if (sameOwner) {
        rememberRoute(routeScope(owner))
        registry.get(heldDonesAtom).keep(Date.now())
      }

      revoke()
    }
  }

  registry.set(apiConnectionAtom, { origin: apiOrigin, csrf: owner.csrf })
  registry.set(sessionAtom, { ...session, owner })

  return session
}
