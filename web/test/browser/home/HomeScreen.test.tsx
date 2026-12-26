// Home over the preview's mock API: what it counts and lists once an account holds more open suggestions than a page.
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import { ACTIONS } from "@envoyos/tide-preview/actions"
import { mockApi } from "@envoyos/tide-preview/server/MockApi"
import { PreviewStore } from "@envoyos/tide-preview/store"
import { holdDate, NOW } from "@envoyos/tide-preview/testing/FixedTime"
import { moveSuggestion } from "@envoyos/tide-preview/world/moves"
import { createAccount } from "@envoyos/tide-preview/world/setup"
import { arriveSuggestion } from "@envoyos/tide-preview/world/toggles"
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page } from "vitest/browser"

import { HomeScreen } from "../../../src/features/home/screens/HomeScreen.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const DAY = 86_400_000
const disposals: Array<() => Promise<void>> = []
beforeEach(() => holdDate())
afterEach(async () => {
  await unmountAll()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  await Promise.all(disposals.splice(0).map((dispose) => dispose()))
})

const render = async (store: PreviewStore) => {
  const api = mockApi(store)
  disposals.push(() => api.dispose())
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => api.handler(new Request(input, init)))
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: "http://tide.test", csrf: "csrf" })
  const router = createRouter({
    routeTree: createRootRoute({ component: HomeScreen }),
    history: createMemoryHistory({ initialEntries: ["/"] })
  })
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <RouterProvider router={router} />
      </RegistryContext.Provider>
    )
  )
}

describe("HomeScreen", () => {
  it("past a page of open suggestions: every one to review counted, the soonest scheduled coming up", async () => {
    sessionStorage.clear()
    const store = new PreviewStore("newPerson", ACTIONS, NOW, "Europe/London")
    store.act(createAccount(JSON.stringify({ handle: "overlap", colour: "#6461e8" })))
    const account = store.world.accounts.at(-1)!.account.id
    // The oldest open suggestions are five scheduled posts, the latest first; a full page of newer ones follows.
    for (const day of [5, 4, 3, 2, 1]) {
      store.act(arriveSuggestion(account, "post", NOW - 1_000 + day))
      const id = store.world.suggestions[0]!.suggestion.id
      store.act(moveSuggestion(id, JSON.stringify({ _tag: "schedule", at: NOW + day * DAY }), NOW))
    }
    for (let n = 0; n < 101; n++) store.act(arriveSuggestion(account, "post", NOW - 500 + n))

    await render(store)

    await expect.element(page.getByRole("link", { name: "Suggestions (101)" }), { timeout: 5_000 }).toBeVisible()
    // Each scheduled post coming up links to the Calendar with its time.
    await expect.poll(() => document.querySelectorAll("a time").length).toBe(4)
  })
})
