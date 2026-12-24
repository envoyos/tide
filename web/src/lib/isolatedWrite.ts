/**
 * A function atom settles with its latest write, so two overlapping writes to one atom interrupt the first and hand
 * both callers the second's result. Each write here gets an atom of its own instead. Its one `Effect.runPromiseExit` is
 * the recorded edge between React events and the atom registry, the same edge `@effect/atom-react`'s `promiseExit`
 * setter uses.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"
import type * as Exit from "effect/Exit"
import type * as AsyncResult from "effect/reactivity/AsyncResult"
import type * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"

/**
 * Writes `value` to a fresh atom from `make` and answers with that write's own result. The atom stays mounted until the
 * write settles, so a caller that goes away never cancels a request already sent.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const writeIsolated = <A, E, W>(
  registry: AtomRegistry.AtomRegistry,
  make: () => Atom.Writable<AsyncResult.AsyncResult<A, E>, W>,
  value: W
): Promise<Exit.Exit<A, E>> => {
  const atom = make()
  const unmount = registry.mount(atom)
  registry.set(atom, value)

  return Effect.runPromiseExit(AtomRegistry.getResult(registry, atom, { suspendOnWaiting: true })).finally(unmount)
}
