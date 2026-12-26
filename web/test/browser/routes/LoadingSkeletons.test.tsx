// The app's screens, styled as it ships them, while their data loads: each skeleton must fit the viewport.
import "../../../src/styles.css"

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "@effect/vitest"
import { install } from "@envoyos/tide-preview/install"
import { holdDate } from "@envoyos/tide-preview/testing/FixedTime"
import { page } from "vitest/browser"

import { everyArea, open, reset } from "./screens.tsx"

// The preview world and the screens read the time: hold it, so every run shows the same day.
beforeAll(() => holdDate())
afterAll(() => vi.useRealTimers())

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

beforeAll(() => install("heavy"))
afterEach(reset)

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
