// The app's own atoms against a preview world: the mock API answers the page's `fetch`, as in preview mode, and a
// registry is signed in to it. Requests keep real fetch semantics: an aborted one never reaches the server.
import { vi } from "@effect/vitest"
import { PreviewApi } from "@envoyos/tide-preview/testing/PreviewApi"
import type { ScenarioId } from "@envoyos/tide-preview/world/cast"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"

import { apiConnectionAtom } from "../../src/lib/api/client.ts"

// A promise and the function that settles it (`Promise.withResolvers` is past the app's target).
const signal = () => {
  let resolve = () => {}
  const promise = new Promise<void>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}

/** A write `hold` stopped: `arrived` succeeds once it reached the server, `release` lets it through. */
export interface HeldWrite {
  readonly arrived: Effect.Effect<void>
  readonly release: Effect.Effect<void>
}

/** A registry signed in to a preview world, and the requests its atoms send. */
export class PreviewAtoms extends Context.Service<PreviewAtoms, {
  readonly registry: AtomRegistry.AtomRegistry
  /** Every request's URL, in order. */
  readonly requests: ReadonlyArray<URL>
  /** Reads of these paths (without `/tide`) fail as a dropped connection does, until taken out. */
  readonly down: Set<string>
  /** Stops the next write whose path includes `part` until it is released. */
  readonly hold: (part: string) => HeldWrite
  /** Listens from now for the next request to `path`: the effect succeeds once it has arrived. */
  readonly requested: (path: string) => Effect.Effect<void>
}>()("@envoyos/tide-web/test/PreviewAtoms") {
  static readonly layer = (scenario: ScenarioId) =>
    Layer.effect(
      PreviewAtoms,
      Effect.gen(function*() {
        const { fetch: serve } = yield* PreviewApi
        const requests: Array<URL> = []
        const down = new Set<string>()
        const held = new Map<string, { readonly arrive: () => void; readonly released: Promise<void> }>()
        const waiting = new Set<(url: URL) => void>()

        const requested = (path: string): Effect.Effect<void> => {
          const arrival = signal()
          const listener = (url: URL) => {
            if (url.pathname !== path) return
            waiting.delete(listener)
            arrival.resolve()
          }
          waiting.add(listener)
          return Effect.promise(() => arrival.promise)
        }

        const hold = (part: string): HeldWrite => {
          const arrival = signal()
          const release = signal()
          held.set(part, { arrive: arrival.resolve, released: release.promise })
          return { arrived: Effect.promise(() => arrival.promise), release: Effect.sync(release.resolve) }
        }

        const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
          const request = new Request(input, init)
          const url = new URL(request.url)
          requests.push(url)
          for (const listener of waiting) listener(url)
          if (request.method === "GET" && down.has(url.pathname.replace(/^\/tide/, ""))) {
            throw new TypeError("Failed to fetch")
          }
          const entry = request.method === "GET" ? undefined : [...held].find(([part]) => url.pathname.includes(part))
          if (entry !== undefined) {
            const [part, write] = entry
            held.delete(part)
            write.arrive()
            await new Promise<void>((resolve, reject) => {
              request.signal.addEventListener("abort", () => reject(request.signal.reason))
              void write.released.then(resolve)
            })
          }
          return serve(request)
        }

        yield* Effect.acquireRelease(
          Effect.sync(() => vi.stubGlobal("fetch", fetch)),
          () => Effect.sync(() => vi.unstubAllGlobals())
        )
        const registry = yield* Effect.acquireRelease(
          Effect.sync(() => AtomRegistry.make()),
          (registry) => Effect.sync(() => registry.dispose())
        )
        registry.set(apiConnectionAtom, { origin: "http://tide.test", csrf: "csrf" })
        return { registry, requests, down, hold, requested }
      })
    ).pipe(Layer.provideMerge(PreviewApi.layer(scenario)))
}
