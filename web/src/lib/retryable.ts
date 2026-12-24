/**
 * An atom built with `Atom.make(get => ...)` has no refresh of its own: the registry only recomputes it from the same
 * cached reads, so a "Try again" on it shows the same failure. Only failed reads are refreshed: refreshing a state
 * atom, such as the account scope, would reset it.
 * @stability unstable
 * @since 0.0.1
 */
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"

/**
 * Builds an atom derived from others, whose refresh reads again each source that failed in its latest run.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const retryable = <A>(read: (get: <B>(atom: Atom.Atom<B>) => B) => A): Atom.Atom<A> => {
  let failed: ReadonlyArray<Atom.Atom<unknown>> = []

  return Atom.readable((get) => {
    const failures: Array<Atom.Atom<unknown>> = []
    const value = read((atom) => {
      const result = get(atom)
      if (AsyncResult.isAsyncResult(result) && AsyncResult.isFailure(result)) failures.push(atom)
      return result
    })

    failed = failures
    return value
  }, (refresh) => {
    for (const atom of failed) refresh(atom)
  })
}
