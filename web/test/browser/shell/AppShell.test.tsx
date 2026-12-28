// The app's real stylesheet, so what is visible is what a person sees.
import "../../../src/styles.css"

import { afterAll, beforeAll, describe, expect, it, vi } from "@effect/vitest"
import { install } from "@envoyos/tide-preview/install"
import { holdDate } from "@envoyos/tide-preview/testing/FixedTime"
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { page, userEvent } from "vitest/browser"

import { openSession } from "../../../src/lib/session/session.ts"
import { Preferences } from "../../../src/providers/Preferences.tsx"
import { getRouter } from "../../../src/router.tsx"
import { mount, unmountAll } from "../mount.ts"

// The preview world and the screens read the time: hold it, so every run shows the same day.
beforeAll(() => holdDate())
afterAll(() => vi.useRealTimers())

afterAll(unmountAll)

// The heavy preview as `client.tsx` mounts it, on a memory history so the test page's own URL stays put.
const open = async () => {
  await unmountAll()
  sessionStorage.clear()
  install("heavy")
  const session = openSession({ installation: "preview", actor: "preview", csrf: "preview", revision: "heavy" })
  const router = getRouter(session, createMemoryHistory({ initialEntries: ["/home"] }))
  const host = document.createElement("div")
  mount(host).render(
    <StrictMode>
      <session.Boundary denied={<p>Denied</p>}>
        <Preferences>
          <RouterProvider router={router} />
        </Preferences>
      </session.Boundary>
    </StrictMode>
  )
  // Ahead of the preview panel, where index.html puts the app's root.
  document.body.prepend(host)
  await vi.waitFor(() => page.getByRole("heading", { level: 1, name: "Home" }).element(), { timeout: 4_000 })
  return router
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

describe("the page frame on a desktop", () => {
  let router: Awaited<ReturnType<typeof open>>
  beforeAll(async () => {
    await page.viewport(1440, 900)
    router = await open()
  })

  const frameAt = (to: string) => {
    router.history.push(to)
    return vi.waitFor(() => {
      const heading = document.querySelector("main h1")
      if (heading === null || router.state.resolvedLocation?.pathname !== to) throw new Error("Not there yet")
      return heading.closest("main > *")!
    }, { timeout: 4_000 })
  }

  for (const to of ["/library", "/suggestions"]) {
    it(`${to} is a column of posts, 720 px wide`, async () => {
      const frame = await frameAt(to)
      expect(Math.round(frame.getBoundingClientRect().width)).toBe(720)
    })
  }

  // Compared with the room there is, because a system with classic scrollbars has less of it.
  for (const to of ["/home", "/people", "/activity", "/growth", "/library/1860000000000005100", "/asks"]) {
    it(`${to} fills the window beside the sidebar`, async () => {
      const frame = await frameAt(to)
      expect(Math.round(frame.getBoundingClientRect().width)).toBe(frame.closest("main")!.clientWidth)
    })
  }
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
