// Suggestions over the preview's mock API: its heading, and what the Kept tab says it holds.
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, assert, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import { PreferenceContext } from "@envoyos/react/Preferences"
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
import { page, userEvent } from "vitest/browser"

import type { HomeSearch } from "../../../src/features/home/model/search.ts"
import { SuggestionsScreen } from "../../../src/features/home/screens/SuggestionsScreen.tsx"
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

/** A new account with one kept post. */
const keptStore = () => {
  sessionStorage.clear()
  const store = new PreviewStore("newPerson", ACTIONS, NOW, "Europe/London")
  store.act(createAccount(JSON.stringify({ handle: "keeper", colour: "#6461e8" })))
  store.act(arriveSuggestion(store.world.accounts.at(-1)!.account.id, "post", NOW - 1_000))
  store.act(moveSuggestion(store.world.suggestions[0]!.suggestion.id, JSON.stringify({ _tag: "keep" }), NOW))
  return store
}

const PREFERENCES = { values: {}, set: () => {} }

const render = async (
  store: PreviewStore,
  search: HomeSearch,
  answer?: (request: Request) => Promise<Response> | undefined
) => {
  const api = mockApi(store)
  disposals.push(() => api.dispose())
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    return answer?.(request) ?? api.handler(request)
  })
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: "http://tide.test", csrf: "csrf" })
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <SuggestionsScreen search={search} onSearch={vi.fn()} /> }),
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

describe("SuggestionsScreen", () => {
  it("names itself in a heading people can see", async () => {
    await render(keptStore(), {})

    const heading = page.getByRole("heading", { level: 1, name: "Suggestions" })
    await expect.element(heading, { timeout: 5_000 }).toBeInTheDocument()
    assert.isFalse(heading.element().classList.contains("sr-only"))
  })

  it("the Kept tab says what kept means", async () => {
    await render(keptStore(), { show: "kept" })

    await expect.element(page.getByText("Kept for later", { exact: false }), { timeout: 5_000 }).toBeVisible()
  })
  it("a skip that fails keeps its reasons and note for the next try", async () => {
    let fail = () => {}
    const refused = new Promise<Response>((_, reject) => {
      fail = () => reject(new TypeError("Failed to fetch"))
    })
    await render(
      keptStore(),
      { show: "kept" },
      (request) => request.url.endsWith("/skip") ? refused : undefined
    )
    const row = page.getByRole("article")
    const dialog = page.getByRole("dialog")

    await userEvent.click(row.getByRole("button", { name: "Skip" }))
    await userEvent.click(dialog.getByRole("button", { name: "Too long" }))
    await userEvent.fill(dialog.getByRole("textbox"), "Half as long.")
    await userEvent.click(dialog.getByRole("button", { name: "Skip" }))
    // The row leaves with its dialog before the server answers, and comes back once it fails.
    await expect.element(row).not.toBeInTheDocument()
    fail()

    await userEvent.click(row.getByRole("button", { name: "Skip" }))
    await expect.element(dialog.getByRole("textbox")).toHaveValue("Half as long.")
    await expect.element(dialog.getByRole("button", { name: "Too long" })).toHaveAttribute("aria-pressed", "true")
  })
})
