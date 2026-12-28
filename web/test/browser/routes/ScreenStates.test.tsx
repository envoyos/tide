// The app's screens, styled as it ships them, while their data fails or AI can't run.
import "../../../src/styles.css"

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "@effect/vitest"
import { install } from "@envoyos/tide-preview/install"
import { previewStore } from "@envoyos/tide-preview/store"
import { holdDate } from "@envoyos/tide-preview/testing/FixedTime"
import { page } from "vitest/browser"

import { unmountAll } from "../mount.ts"
import { everyArea, open, reset } from "./screens.tsx"

// The preview world and the screens read the time: hold it, so every run shows the same day.
beforeAll(() => holdDate())
afterAll(() => vi.useRealTimers())

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

beforeAll(() => install("heavy"))
afterEach(reset)

describe("a screen whose data fails keeps its toolbar, with the problem where the content goes", () => {
  const main = () => page.getByRole("main")

  it.each([
    ["/home", () => main().getByRole("heading", { name: "Home" }), "Couldn't load your accounts."],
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
