/**
 * The launch seed: the reads the bootstrap already carried, which each query takes once instead of asking Tide. A
 * transport outage keeps the last read.
 * @stability unstable
 * @since 0.0.1
 */
import { isRetryable } from "@envoyos/tide-domain/Errors"
import type { Launch } from "@envoyos/tide-domain/Launch"
import type { Preferences } from "@envoyos/tide-domain/users/Preferences"
import { Cause, Option } from "effect"
import { isHttpClientError } from "effect/http/HttpClientError"
import type { AtomRegistry } from "effect/reactivity"
import * as AsyncResult from "effect/reactivity/AsyncResult"

/**
 * The reads the launch summary may seed.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type InitialReads = Partial<Pick<typeof Launch.Type, "current" | "accounts" | "settings">> & {
  preferences?: Preferences
}

// Each query can consume its own seed once. Later invalidations always read from Tide.
const reads = new WeakMap<AtomRegistry.AtomRegistry, InitialReads>()

/**
 * Seeds `registry` with the launch's reads, replacing any earlier seed.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const seed = (registry: AtomRegistry.AtomRegistry, initial: InitialReads) => reads.set(registry, initial)

/**
 * Takes the seeded read for `key` once: the first read gets it, and later reads get `undefined` and ask Tide.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export function take<K extends keyof InitialReads>(registry: AtomRegistry.AtomRegistry, key: K) {
  const initial = reads.get(registry)
  if (!initial) return undefined

  const value = initial[key]
  delete initial[key]

  return value
}

/**
 * Keeps the last success through a transport outage or a retryable error, inside this grant. A refusal can't keep it
 * and shows as the failure.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export function duringRefresh<A, E>(result: AsyncResult.AsyncResult<A, E>): AsyncResult.AsyncResult<A, E> {
  if (!AsyncResult.isFailure(result) || Option.isNone(result.previousSuccess)) return result

  const error = Option.getOrUndefined(Cause.findErrorOption(result.cause))
  if (isRetryable(error) || (isHttpClientError(error) && error.reason._tag === "TransportError")) {
    return result.previousSuccess.value
  }

  return result
}
