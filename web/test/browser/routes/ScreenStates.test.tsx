// The app's screens, mounted as the app mounts them and styled as it ships them, while their data fails or loads, or AI
// can't run: so layout (overflow) can be measured too.
import "../../../src/styles.css"

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "@effect/vitest"
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router"
import { act } from "react"
import { page } from "vitest/browser"

import { bind } from "../../../src/lib/atomRegistry.ts"
import { install } from "../../../src/preview/install.ts"
import { NETWORK_AREAS } from "../../../src/preview/network.ts"
import { previewStore } from "../../../src/preview/store.ts"
import { Preferences } from "../../../src/providers/Preferences.tsx"
import { getRouter } from "../../../src/router.tsx"
import { holdDate } from "../../utils/FixedTime.ts"
import { mount, unmountAll } from "../mount.ts"

// The preview world and the screens read the time: hold it, so every run shows the same day.
beforeAll(() => holdDate())
afterAll(() => vi.useRealTimers())

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

beforeAll(() => install("heavy"))

// The preview's switches are kept for the tab: each test starts from a working world.
afterEach(async () => {
  await unmountAll()
  const store = previewStore()
  for (const area of NETWORK_AREAS) store.setNetwork(area.id, "normal")
  for (const key of ["draftingOff", "modelsOff", "outOfBudget"] as const) store.set(key, false)
  await page.viewport(1440, 900)
})

// A grant revision of its own for each screen, so none reuses another's reads.
let opened = 0
const open = async (path: string) => {
  const Boundary = bind("preview", "", `states-${opened++}`)
  const router = getRouter(createMemoryHistory({ initialEntries: [path] }))
  await act(async () =>
    mount(document.createElement("div")).render(
      <Boundary denied={null}>
        <Preferences>
          <RouterProvider router={router} />
        </Preferences>
      </Boundary>
    )
  )
}

// The session and the live stream keep working: the screen's own data is what fails or hangs.
const everyArea = (mode: "error" | "loading") => {
  const store = previewStore()
  for (const area of NETWORK_AREAS) if (area.id !== "session" && area.id !== "live") store.setNetwork(area.id, mode)
}

describe("a screen whose data fails keeps its toolbar, with the problem where the content goes", () => {
  const main = () => page.getByRole("main")

  it.each([
    ["/home", () => main().getByRole("link", { name: "Growth" }), "Couldn't load your accounts."],
    ["/suggestions", () => main().getByRole("tab", { name: /^All/ }), "Couldn't load what's waiting."],
    ["/calendar", () => main().getByRole("button", { name: "Today" }), "Couldn't load your calendar."],
    ["/activity", () => main().getByRole("tab", { name: "Timeline" }), "Couldn't load your activity."],
    ["/library", () => main().getByRole("link", { name: "Saved" }), "Couldn't load your library."],
    ["/people", () => main().getByRole("searchbox", { name: "Search people" }), "Couldn't load people."]
  ])("%s", async (path, control, problem) => {
    everyArea("error")
    await open(path)

    await expect.element(main().getByText(problem)).toBeVisible()
    await expect.element(control()).toBeVisible()
    await expect.element(main().getByRole("button", { name: "Try again" })).toBeVisible()
  })
})

describe("AI that can't run says so before anything is asked", () => {
  const turn = (key: "draftingOff" | "modelsOff" | "outOfBudget") => previewStore().set(key, true)
  const settingsLink = () => page.getByRole("main").getByRole("link", { name: "AI settings" })

  it.each(
    [
      ["draftingOff", "Ask needs a drafting profile."],
      ["modelsOff", "Ask needs a provider and a drafting profile."],
      ["outOfBudget", "You've reached the daily AI limit"]
    ] as const
  )("Ask, with %s", async (key, words) => {
    turn(key)
    await open("/asks")

    await expect.element(page.getByText(words, { exact: false })).toBeVisible()
    await expect.element(settingsLink()).toHaveAttribute("href", "/settings/ai")
  })

  it.each(
    [
      ["draftingOff", "No drafting model is set up."],
      ["modelsOff", "AI isn't set up."],
      ["outOfBudget", "The day's AI budget is spent."]
    ] as const
  )("Suggestions, with %s", async (key, words) => {
    turn(key)
    await open("/suggestions")

    await expect.element(page.getByText(words, { exact: false })).toBeVisible()
    await expect.element(settingsLink()).toHaveAttribute("href", "/settings/ai")
  })

  it("with AI working, neither says anything", async () => {
    await open("/suggestions")
    await expect.element(page.getByRole("tab", { name: /^All/ })).toBeVisible()
    await expect.element(settingsLink()).not.toBeInTheDocument()

    await unmountAll()
    await open("/asks")
    // The newest sample ask is hours old, so its day reads "Today" or, just after midnight, "Yesterday".
    await expect.element(page.getByRole("heading", { level: 2 }).first()).toBeVisible()
    await expect.element(settingsLink()).not.toBeInTheDocument()
  })
})

describe("loading skeletons fit the viewport", () => {
  const ROUTES = [
    "/home",
    "/suggestions",
    "/calendar",
    "/activity",
    "/library",
    "/library/1860000000000005100",
    "/people",
    "/growth",
    "/growth/posts/1860000000000005101",
    "/asks",
    "/settings/profile"
  ]

  it.each([390, 1440].flatMap((width) => ROUTES.map((path) => [width, path] as const)))(
    "at %i px: %s",
    async (width, path) => {
      await page.viewport(width, 900)
      everyArea("loading")
      await open(path)

      // Skullet marks the skeleton loading once it has drawn the sample: the layout to check is on screen.
      await expect.poll(() => document.querySelector("main [skullet-loading]"), { timeout: 5_000 }).not.toBeNull()
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width)
    }
  )
})
