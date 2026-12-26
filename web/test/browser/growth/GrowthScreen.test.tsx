// Growth's Overview over the preview's mock API, with the heavy scenario's flagged account.
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import { PreferenceContext } from "@envoyos/react/Preferences"
import { ACTIONS } from "@envoyos/tide-preview/actions"
import { mockApi } from "@envoyos/tide-preview/server/MockApi"
import { PreviewStore } from "@envoyos/tide-preview/store"
import { holdDate, NOW } from "@envoyos/tide-preview/testing/FixedTime"
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page } from "vitest/browser"

import { GrowthScreen } from "../../../src/features/growth/screens/GrowthScreen.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const disposals: Array<() => Promise<void>> = []
beforeEach(() => holdDate())
afterEach(async () => {
  await unmountAll()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  await Promise.all(disposals.splice(0).map((dispose) => dispose()))
})

// No health banner hidden for today.
const PREFERENCES = { values: {}, set: () => undefined }

const render = async () => {
  sessionStorage.clear()
  const api = mockApi(new PreviewStore("heavy", ACTIONS, NOW, "Europe/London"))
  disposals.push(() => api.dispose())
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => api.handler(new Request(input, init)))
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: "http://tide.test", csrf: "csrf" })
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <GrowthScreen search={{}} onSearch={() => undefined} /> }),
    history: createMemoryHistory({ initialEntries: ["/"] })
  })
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <PreferenceContext value={PREFERENCES}>
          <RouterProvider router={router} />
        </PreferenceContext>
      </RegistryContext.Provider>
    )
  )
}

describe("GrowthScreen", () => {
  it("leads with the health alert, and names the posts' figures for what they are", async () => {
    await render()

    const health = page.getByRole("region", { name: "Account health" })
    const figures = page.getByRole("heading", { name: "Your posts from the last 7 days" })
    await expect.element(health, { timeout: 5_000 }).toBeVisible()
    await expect.element(figures).toBeVisible()
    // Before the figures in reading order, so it sits above the fold.
    expect(health.element().compareDocumentPosition(figures.element()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
