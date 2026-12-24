import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest"
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { page, userEvent } from "vitest/browser"

import { bind } from "../../../src/lib/atomRegistry.ts"
import { install } from "../../../src/preview/install.ts"
import type { ScenarioId } from "../../../src/preview/world/cast.ts"
import { Preferences } from "../../../src/providers/Preferences.tsx"
import { routeTree } from "../../../src/routeTree.gen.ts"
import { mount, unmountAll } from "../mount.ts"

afterAll(unmountAll)

const ROUTES = [
  "/home",
  "/suggestions",
  "/calendar",
  "/library",
  "/library/saved",
  "/people",
  "/activity",
  "/growth",
  "/growth/posts",
  "/growth/health",
  "/growth/audience",
  "/growth/experiments",
  "/growth/what-works",
  "/growth/niche",
  "/asks",
  "/settings/general",
  "/settings/accounts",
  "/settings/memory",
  "/settings/devices",
  "/settings/ai",
  "/settings/storage",
  "/settings/security"
] as const

const PROBLEM = /Couldn.t load|Something went wrong|isn.t available/

// The app as `client.tsx` mounts it in preview, on a memory history so the test page's own URL stays put. Each
// install answers the API before the one it replaces, so the scenario mounted last is the one served.
const open = async (scenario: ScenarioId) => {
  await unmountAll()
  sessionStorage.clear()
  install(scenario)
  const Boundary = bind("preview", "preview", scenario)
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ["/home"] }) })
  mount(document.createElement("div")).render(
    <StrictMode>
      <Boundary denied={<p>Denied</p>}>
        <Preferences>
          <RouterProvider router={router} />
        </Preferences>
      </Boundary>
    </StrictMode>
  )
  return router
}

// Every skeleton gone and staying gone; then what the screen says.
const settled = async () => {
  const loading = () => document.querySelector("main") === null || document.querySelector("[aria-label^='Loading']")
  await expect.poll(loading, { timeout: 4_000 }).toBeFalsy()
  await new Promise((resolve) => setTimeout(resolve, 350))
  await expect.poll(loading, { timeout: 2_000 }).toBeFalsy()
  return document.querySelector("main")!.textContent ?? ""
}

for (const scenario of ["newPerson", "heavy"] as const) {
  describe(`preview, ${scenario}`, () => {
    let router: Awaited<ReturnType<typeof open>>
    beforeAll(async () => {
      router = await open(scenario)
    })

    for (const to of ROUTES) {
      it(`${to} loads without a problem`, async () => {
        await router.navigate({ to })
        expect(await settled()).not.toMatch(PROBLEM)
      })
    }
  })
}

describe("preview, heavy's log", () => {
  let router: Awaited<ReturnType<typeof open>>
  beforeAll(async () => {
    router = await open("heavy")
  })

  it("Activity shows sessions", async () => {
    await router.navigate({ to: "/activity" })
    expect(await settled()).not.toContain("Nothing captured yet")
  })

  it("a person's history shows what passed between them", async () => {
    await router.navigate({ to: "/people/$handle", params: { handle: "kofi_ships" } })
    expect(await settled()).not.toContain("Nothing between you yet")
  })

  it("a top post cut short names the whole post, and so does its page's heading", async () => {
    await router.navigate({ to: "/growth" })
    await settled()
    const post = document.querySelector<HTMLAnchorElement>("main a[href^='/growth/posts/']")!
    expect(post.title).toBe(post.textContent)

    await userEvent.click(post)
    await settled()
    const heading = document.querySelector<HTMLElement>("main h2")!
    expect(heading.textContent!.length).toBeGreaterThan(40)
    expect(heading.title).toBe(heading.textContent)
  })
})

describe("preview, the owner's clock", () => {
  let router: Awaited<ReturnType<typeof open>>
  beforeAll(async () => {
    router = await open("heavy")
  })

  it("is 24-hour until the owner picks 12-hour in Settings, and every screen follows it", async () => {
    await router.navigate({ to: "/settings/agent" })
    await expect.element(page.getByText("Sunday 18:00")).toBeVisible()

    await router.navigate({ to: "/settings/general" })
    await userEvent.click(page.getByRole("combobox", { name: "Clock" }))
    await userEvent.click(page.getByRole("option", { name: "12-hour (9:30 PM)" }))
    await router.navigate({ to: "/settings/agent" })

    await expect.element(page.getByText("Sunday 6:00 PM")).toBeVisible()
  })
})

describe("preview, sharing a draft for review", () => {
  const dialog = page.getByRole("dialog")
  const review = page.getByRole("region", { name: "Draft for review" })
  const share = async () => {
    await userEvent.click(page.getByRole("button", { name: "More actions" }).first())
    await userEvent.click(page.getByRole("menuitem", { name: "Share for review…" }))
  }
  beforeAll(async () => {
    const router = await open("heavy")
    await router.navigate({ to: "/suggestions" })
  })

  it("approves the draft and creates a link that allows comments", async () => {
    await share()
    await userEvent.click(dialog.getByRole("checkbox", { name: "Allow comments" }))
    await userEvent.click(dialog.getByRole("button", { name: "Preview" }))
    await userEvent.click(dialog.getByRole("button", { name: "Approve and create link" }))
    await expect.element(dialog.getByRole("heading", { name: "Review link created" })).toBeVisible()
  })

  it("opens the review page, where a reviewer comments", async () => {
    await userEvent.click(dialog.getByRole("link", { name: "Open review" }))
    await userEvent.fill(review.getByRole("textbox", { name: "Comment" }), "Lead with the number.")
    await userEvent.click(review.getByRole("button", { name: "Send comment" }))
    await expect.element(review.getByText("Lead with the number.")).toBeVisible()
    await userEvent.click(review.getByRole("button", { name: "Back to Tide" }))
    await expect.element(review).not.toBeInTheDocument()
  })

  it("shows the owner the comment, and revokes the link", async () => {
    await userEvent.click(dialog.getByRole("button", { name: "Close" }).first())
    await share()
    await expect.element(dialog.getByText("Lead with the number.")).toBeVisible()
    await userEvent.click(dialog.getByRole("button", { name: "Revoke link" }))
    await expect.element(dialog.getByRole("button", { name: "Revoke link" })).not.toBeInTheDocument()
  })
})
