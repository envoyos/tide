import { afterAll, afterEach, assert, beforeAll, describe, expect, it, vi } from "@effect/vitest"
import { install } from "@envoyos/tide-preview/install"
import { previewStore } from "@envoyos/tide-preview/store"
import { holdDate } from "@envoyos/tide-preview/testing/FixedTime"
import { page, userEvent } from "vitest/browser"

import { turnsOf } from "../../../src/features/ask/model/thread.ts"
import { open, reset } from "../routes/screens.tsx"

// The preview world and the screens read the time: hold it, so every run shows the same day.
beforeAll(() => holdDate())
afterAll(() => vi.useRealTimers())

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

beforeAll(() => install("heavy"))
afterEach(reset)

describe("a past conversation", () => {
  it("that failed to load: loads on Try again, and a follow-up adds to it once", async () => {
    const store = previewStore()
    const { conversation, messages } = store.world.asks[0]!
    const asked = turnsOf(messages).find((turn) => turn._tag === "You")
    assert.isDefined(asked)

    store.setNetwork("ask", "error")
    await open(`/asks/${conversation.id}`)
    await expect.element(page.getByText("Couldn't load this conversation.")).toBeVisible()

    store.setNetwork("ask", "normal")
    await userEvent.click(page.getByRole("button", { name: "Try again" }))
    await expect.element(page.getByRole("heading", { level: 1, name: conversation.title! })).toBeVisible()

    const requests = vi.spyOn(window, "fetch")
    const reads = (path: string) => requests.mock.calls.filter(([url]) => String(url).endsWith(path)).length
    await userEvent.fill(page.getByRole("textbox", { name: "Message to Ask tide" }), "Keep the second one")
    await userEvent.click(page.getByRole("button", { name: "Send" }))
    await expect.element(page.getByRole("button", { name: "Stop" })).toBeVisible()
    await expect.element(page.getByRole("button", { name: "Stop" })).not.toBeInTheDocument()

    // The finished run has what depends on it read again, but never the thread its turns were added to.
    await expect.poll(() => reads("/tide/models/status")).toBeGreaterThan(0)
    assert.strictEqual(reads(`/tide/ask/conversations/${conversation.id}`), 0)
    await expect.element(page.getByText("You:Keep the second one")).toBeVisible()
    await expect.element(page.getByText(`You:${asked.text}`)).toBeVisible()
  })
})
