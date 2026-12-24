// The app's real stylesheet, so what is visible is what a person sees.
import "../../../src/styles.css"

import { afterAll, beforeAll, describe, expect, it, vi } from "@effect/vitest"
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { page, userEvent } from "vitest/browser"

import { bind } from "../../../src/lib/atomRegistry.ts"
import { install } from "../../../src/preview/install.ts"
import { Preferences } from "../../../src/providers/Preferences.tsx"
import { routeTree } from "../../../src/routeTree.gen.ts"
import { mount, unmountAll } from "../mount.ts"

afterAll(unmountAll)

// The heavy preview as `client.tsx` mounts it, on a memory history so the test page's own URL stays put.
const open = async () => {
  await unmountAll()
  sessionStorage.clear()
  install("heavy")
  const Boundary = bind("preview", "preview", "heavy")
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ["/home"] }) })
  const host = document.createElement("div")
  mount(host).render(
    <StrictMode>
      <Boundary denied={<p>Denied</p>}>
        <Preferences>
          <RouterProvider router={router} />
        </Preferences>
      </Boundary>
    </StrictMode>
  )
  // Ahead of the preview panel, where index.html puts the app's root.
  document.body.prepend(host)
  await vi.waitFor(() => page.getByRole("heading", { level: 1, name: "Home" }).element(), { timeout: 4_000 })
}

describe("the shell on a desktop", () => {
  beforeAll(async () => {
    await page.viewport(1440, 900)
    await open()
  })

  it("starts with a skip link that moves focus to the page", async () => {
    document.body.focus()
    await userEvent.tab()
    const skip = page.getByRole("link", { name: "Skip to content" })
    await expect.element(skip).toHaveFocus()
    expect(skip.element().getBoundingClientRect().width).toBeGreaterThan(40)

    await userEvent.keyboard("{Enter}")
    expect(document.activeElement).toBe(document.querySelector("main"))
  })

  it("names the palette for what it does: going to a view, setting or action", async () => {
    await userEvent.click(page.getByRole("button", { name: "Go to" }))
    await expect.element(page.getByRole("dialog", { name: "Go to" })).toBeVisible()
    await userEvent.keyboard("{Escape}")
  })
})

describe("the shell on a phone", () => {
  beforeAll(async () => {
    await page.viewport(390, 844)
    await open()
  })

  it("labels each tab under its icon", async () => {
    // The sidebar's list of views is hidden at this width, so this is the tab bar.
    const tabs = page.getByRole("navigation", { name: "Views" })
    for (const label of ["Home", "Suggestions", "Calendar", "Growth", "People", "Menu"]) {
      const text = tabs.getByText(label, { exact: true })
      await expect.element(text).toBeVisible()
      expect(text.element().getBoundingClientRect().width).toBeGreaterThan(16)
    }
  })
})
