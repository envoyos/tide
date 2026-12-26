/**
 * What a route reads before it shows.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"
import type * as AsyncResult from "effect/reactivity/AsyncResult"
import type * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"

/**
 * What every route's loader and head get: the registry of the session the router was built for.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface RouteContext {
  readonly registry: AtomRegistry.AtomRegistry
}

/**
 * Reads `atoms` together for a route loader, waiting at most a second. Failures and the timeout are left for the screen
 * to show.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const preload = (
  { registry }: RouteContext,
  atoms: ReadonlyArray<Atom.Atom<AsyncResult.AsyncResult<unknown, unknown>>>
) =>
  Effect.forEach(atoms, (atom) => AtomRegistry.getResult(registry, atom).pipe(Effect.exit), {
    concurrency: "unbounded",
    discard: true
  }).pipe(Effect.timeoutOption("1 second"), Effect.asVoid, Effect.runPromise)
