import { afterAll, afterEach, assert, beforeAll, describe, expect, it, vi } from "@effect/vitest"
import { install } from "@envoyos/tide-preview/install"
import { holdDate } from "@envoyos/tide-preview/testing/FixedTime"
import { previewId } from "@envoyos/tide-preview/world/ids"
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router"
import { act } from "react"
import { page } from "vitest/browser"

import { openSession } from "../../../src/lib/session/session.ts"
import { getRouter } from "../../../src/router.tsx"
import { Route as HomeRoute } from "../../../src/routes/_app/home.tsx"
import { mount, unmountAll } from "../mount.ts"

// The preview world and the screens read the time: hold it, so every run shows the same day.
beforeAll(() => holdDate())
afterAll(() => vi.useRealTimers())

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

// The whole app, signed in to the preview's sample workspace, as `pnpm preview` serves it.
beforeAll(() => install("heavy"))

const open = async (path: string) => {
  const session = openSession({ installation: "preview", actor: "preview", csrf: "preview", revision: `test-${path}` })
  const router = getRouter(session, createMemoryHistory({ initialEntries: [path] }))
  await act(async () =>
    mount(document.createElement("div")).render(
      <session.Boundary denied={null}>
        <RouterProvider router={router} />
      </session.Boundary>
    )
  )
}

const frame = () => page.getByRole("navigation").first()

describe("a path the app can't show", () => {
  it("an unknown path: says so inside the frame, with the way Home", async () => {
    await open("/nope-not-a-page")

    await expect.element(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible()
    await expect.element(frame()).toBeInTheDocument()
    await expect.element(page.getByRole("link", { name: "Go to Home" })).toHaveAttribute("href", "/home")
    await expect.poll(() => document.title).toBe("Not found")
  })

  it("a malformed Ask conversation id: says not found inside the frame", async () => {
    await open("/asks/not-an-id")

    await expect.element(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible()
    await expect.element(frame()).toBeInTheDocument()
    await expect.poll(() => document.title).toBe("Not found")
  })

  it("an Ask conversation that doesn't exist: says so, with the way back to Ask", async () => {
    await open(`/asks/${previewId("conversation", 999_999)}`)

    await expect.element(page.getByRole("heading", { name: "This conversation doesn't exist" })).toBeVisible()
    await expect.element(page.getByRole("link", { name: "Back to Ask" })).toHaveAttribute("href", "/asks")
    await expect.element(page.getByText("Couldn't load this conversation.")).not.toBeInTheDocument()
  })

  it("an X account that doesn't exist: says so, with the way back to X accounts", async () => {
    await open(`/settings/accounts/${previewId("account", 999_999)}`)

    await expect.element(page.getByRole("heading", { name: "This account doesn't exist" })).toBeVisible()
    // The frame's arrow says the same: the empty state's own button is the one in words.
    const back = page.getByRole("link", { name: "Back to X accounts" }).filter({ hasText: "Back to X accounts" })
    await expect.element(back).toHaveAttribute("href", "/settings/accounts")
  })

  it("a person tide hasn't met: says so, with the way back to People", async () => {
    await open("/people/nosuchperson1")

    await expect.element(page.getByRole("heading", { name: /hasn't met @nosuchperson1/ })).toBeVisible()
    await expect.element(page.getByRole("link", { name: "Back to people" })).toHaveAttribute("href", "/people")
    await expect.element(page.getByRole("button", { name: "Try again" })).not.toBeInTheDocument()
  })

  it("a screen that throws: shows the error screen inside the frame, without the error's text; Try again recovers", async () => {
    const { component } = HomeRoute.options
    assert.isDefined(component)
    HomeRoute.update({
      component: () => {
        throw new Error("internal detail")
      }
    })
    try {
      await open("/home")

      await expect.element(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible()
      await expect.element(frame()).toBeInTheDocument()
      await expect.element(page.getByRole("link", { name: "Go to Home" })).toBeVisible()
      await expect.element(page.getByText("internal detail")).not.toBeInTheDocument()
    } finally {
      HomeRoute.update({ component })
    }

    await page.getByRole("button", { name: "Try again" }).click()
    await expect.element(page.getByRole("heading", { name: "Something went wrong" })).not.toBeInTheDocument()
    await expect.element(page.getByRole("heading", { name: "Home", level: 1 })).toBeInTheDocument()
  })
})
