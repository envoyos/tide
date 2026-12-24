import { RegistryContext } from "@effect/atom-react/RegistryContext"
import type * as Exit from "effect/Exit"
import type * as AsyncResult from "effect/reactivity/AsyncResult"
import type * as Atom from "effect/reactivity/Atom"
import { useCallback, useContext } from "react"

import { writeIsolated } from "../lib/isolatedWrite.ts"

/**
 * A setter that runs each write in a fresh atom from `make`, so overlapping writes never interrupt each other and each
 * caller gets its own write's result. `make` must be stable, as a module-level function is.
 */
export function useIsolatedWrite<A, E, W>(
  make: () => Atom.Writable<AsyncResult.AsyncResult<A, E>, W>
): (value: W) => Promise<Exit.Exit<A, E>> {
  const registry = useContext(RegistryContext)
  return useCallback((value: W) => writeIsolated(registry, make, value), [make, registry])
}
