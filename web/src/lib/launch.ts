import { isRetryable } from "@envoyos/tide-domain/Errors"
import type { Launch } from "@envoyos/tide-domain/Launch"
import type { Preferences } from "@envoyos/tide-domain/users/Preferences"
import { Cause, Option } from "effect"
import { isHttpClientError } from "effect/http/HttpClientError"
import type { AtomRegistry } from "effect/reactivity"
import * as AsyncResult from "effect/reactivity/AsyncResult"

export type InitialReads = Partial<Pick<typeof Launch.Type, "current" | "accounts" | "settings">> & {
  preferences?: Preferences
}

// Each query can consume its own seed once. Later invalidations always read from Tide.
const reads = new WeakMap<AtomRegistry.AtomRegistry, InitialReads>()

export const seed = (registry: AtomRegistry.AtomRegistry, initial: InitialReads) => reads.set(registry, initial)

export function take<K extends keyof InitialReads>(registry: AtomRegistry.AtomRegistry, key: K) {
  const initial = reads.get(registry)
  if (!initial) return undefined

  const value = initial[key]
  delete initial[key]

  return value
}

/** A transport outage may retain the last read inside this grant. A refusal cannot. */
export function duringRefresh<A, E>(result: AsyncResult.AsyncResult<A, E>): AsyncResult.AsyncResult<A, E> {
  if (!AsyncResult.isFailure(result) || Option.isNone(result.previousSuccess)) return result

  const error = Option.getOrUndefined(Cause.findErrorOption(result.cause))
  if (isRetryable(error) || (isHttpClientError(error) && error.reason._tag === "TransportError")) {
    return result.previousSuccess.value
  }

  return result
}
