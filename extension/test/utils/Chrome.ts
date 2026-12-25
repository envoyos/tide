// The parts of `chrome` the background and the pages use, in memory, for a test's scope.
import { vi } from "@effect/vitest"
import * as Effect from "effect/Effect"

type Changed = (changes: Record<string, { readonly newValue?: unknown }>, area: string) => void

/** The extension's id in tests, and the address its own pages are at. */
export const EXTENSION_ID = "a".repeat(32)
export const EXTENSION_URL = `chrome-extension://${EXTENSION_ID}/`

/** Stubs `chrome` with `stored` in `chrome.storage.local`, which the test can read back. */
export const stubChrome = (stored: Record<string, unknown> = {}) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const listeners = new Set<Changed>()
      vi.stubGlobal("chrome", {
        runtime: {
          id: EXTENSION_ID,
          getManifest: () => ({ version: "1.0.0" }),
          getURL: (path: string) => EXTENSION_URL + path
        },
        storage: {
          local: {
            get: async (key: string) => key in stored ? { [key]: structuredClone(stored[key]) } : {},
            set: async (next: Record<string, unknown>) => {
              Object.assign(stored, structuredClone(next))
              for (const listener of listeners) {
                listener(
                  Object.fromEntries(Object.entries(next).map(([key, newValue]) => [key, { newValue }])),
                  "local"
                )
              }
            },
            remove: async (key: string) => void delete stored[key]
          },
          onChanged: {
            addListener: (listener: Changed) => listeners.add(listener),
            removeListener: (listener: Changed) => listeners.delete(listener)
          }
        }
      })
      return stored
    }),
    () => Effect.sync(() => vi.unstubAllGlobals())
  )
