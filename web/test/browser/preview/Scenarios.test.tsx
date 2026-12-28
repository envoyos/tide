import { afterAll, beforeAll, describe, expect, it, type MockInstance, vi } from "@effect/vitest"
import { install } from "@envoyos/tide-preview/install"
import { holdDate } from "@envoyos/tide-preview/testing/FixedTime"
import type { ScenarioId } from "@envoyos/tide-preview/world/cast"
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

// Preview must never reach a live server. The first install sends what the mock doesn't answer to the page's
// `fetch`, watched here. Vitest clears a spy's calls before each test, so each test checks its own.
const passedThrough = vi.spyOn(window, "fetch")

// The mock's answers, watched from above the latest install: a read is in flight until its promise settles. The live
// stream stays open, so it never counts.
let served: MockInstance<typeof fetch> | undefined
const answered = new WeakSet<Promise<Response>>()
const reading = () =>
  served?.mock.results.some(({ value }, index) => {
    if (String(served!.mock.calls[index]![0]).endsWith("/tide/events")) return false
    const response = value as Promise<Response>
    void response.finally(() => answered.add(response)).catch(() => {})
    return !answered.has(response)
  }) ?? false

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
  served = vi.spyOn(window, "fetch")
  const session = openSession({ installation: "preview", actor: "preview", csrf: "preview", revision: scenario })
  const router = getRouter(session, createMemoryHistory({ initialEntries: ["/home"] }))
  mount(document.createElement("div")).render(
    <StrictMode>
      <session.Boundary denied={<p>Denied</p>}>
        <Preferences>
          <RouterProvider router={router} />
        </Preferences>
      </session.Boundary>
    </StrictMode>
  )
  return router
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const busy = () =>
  reading() || document.querySelector("main") === null || document.querySelector("[aria-label^='Loading']") !== null

// No read in flight and no skeleton, through two frames in which a finished read could start the next; then what the
// screen says.
const settled = async () => {
  await expect.poll(async () => busy() || (await frame(), await frame(), busy()), { timeout: 6_000 }).toBe(false)
  return document.querySelector("main")!.textContent ?? ""
}

for (const scenario of ["newPerson", "heavy"] as const) {
  describe(`preview, ${scenario}`, () => {
    let router: Awaited<ReturnType<typeof open>>
    beforeAll(async () => {
      router = await open(scenario)
    })

    for (const to of ROUTES) {
      it(`${to} loads without a problem or a request past the mock`, async () => {
        await router.navigate({ to })

        expect(await settled()).not.toMatch(PROBLEM)
        expect(passedThrough.mock.calls).toStrictEqual([])
      })
    }
  })
}

describe("memory the owner types", () => {
  it("a fact added on an account's page is listed for that account", async () => {
    const router = await open("heavy")
    await router.navigate({ to: "/settings/accounts" })
    await settled()
    await userEvent.click(document.querySelector<HTMLAnchorElement>("main a[href^='/settings/accounts/']")!)
    await settled()

    // This page has no styles, so the settings dialog doesn't scroll and a pointer can't reach what is below.
    const press = (role: "radio" | "button", name: string) =>
      page.getByRole(role, { name, exact: true }).element().dispatchEvent(new MouseEvent("click", { bubbles: true }))
    press("radio", "Fact")
    await userEvent.fill(page.getByRole("textbox", { name: "Add to memory" }), "The course opens in March.")
    press("button", "Add")

    await expect.element(page.getByRole("article").filter({ hasText: "The course opens in March." })).toBeVisible()
    await expect.element(page.getByRole("textbox", { name: "Add to memory" })).toHaveValue("")
  })
})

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

describe("preview, connecting the extension", () => {
  it("opens the extension's own page with this server's address and a one-time code", async () => {
    const router = await open("heavy")
    const opened = vi.spyOn(window, "open")
    await router.navigate({ to: "/settings/extension" })

    // The sample's extension runs on macOS, so the button says "Connect again" there and "Connect" elsewhere.
    await userEvent.click(page.getByRole("button", { name: /^Connect( again)?$/ }))
    await expect.poll(() => opened.mock.calls.length).toBe(1)
    const { hash, protocol, pathname } = new URL(String(opened.mock.calls[0]![0]))
    const invitation = new URLSearchParams(hash.slice(1))

    expect([protocol, pathname]).toEqual(["chrome-extension:", "/connect.html"])
    expect(new URL(invitation.get("address")!).origin).toBe(invitation.get("address"))
    expect(invitation.get("code")).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    opened.mock.results[0]!.value?.close()
    opened.mockRestore()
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
