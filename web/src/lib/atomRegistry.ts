/**
 * The bound grant's registry: the atoms of one signed-in owner, and the reads route loaders wait for.
 * @stability unstable
 * @since 0.0.1
 */
import { createRuntime } from "@envoyos/react/Runtime"
import { Effect } from "effect"
import { type AsyncResult, type Atom, AtomRegistry } from "effect/reactivity"

import { apiConnectionAtom } from "./api/client.ts"
import { apiOrigin } from "./api/origins.ts"

/**
 * The registry of the grant bound last. It is unset until `bind` runs, so read it only once the app mounts.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export let browserRegistry: AtomRegistry.AtomRegistry
let grant: ReturnType<typeof createRuntime>

/**
 * Binds the app to one grant: a fresh runtime and registry, with the API connection set. The static router and its
 * loaders live for exactly one grant. Returns the grant's boundary component.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export function bind(principal: string, token: string, grantRevision: string) {
  grant = createRuntime({ app: "tide", principal, grantRevision })
  browserRegistry = grant.registry
  browserRegistry.set(apiConnectionAtom, { origin: apiOrigin, csrf: token })

  return grant.Boundary
}

/**
 * Reads `atoms` together for a route loader, waiting at most a second. Failures and the timeout are left for the screen
 * to show.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const preload = (atoms: ReadonlyArray<Atom.Atom<AsyncResult.AsyncResult<unknown, unknown>>>) =>
  Effect.forEach(atoms, (atom) => AtomRegistry.getResult(browserRegistry, atom).pipe(Effect.exit), {
    concurrency: "unbounded",
    discard: true
  }).pipe(Effect.timeoutOption("1 second"), Effect.asVoid, Effect.runPromise)

/**
 * Revokes the bound grant and drops its atoms.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const discardGrant = () => grant.revoke()

/**
 * Revokes the bound grant and loads `path` in place of the app.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export const leaveSession = (path: string): void => {
  grant.revoke()
  window.location.replace(path)
}
