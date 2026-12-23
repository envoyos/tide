import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { cdp, userEvent } from "vitest/browser"

import { HapticsProvider } from "../../src/haptics.tsx"
import { createToaster } from "../../src/toast.tsx"
import { Toaster } from "../../src/toaster.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(async () => {
  await unmountAll()
  await cdp().send("Emulation.setEmulatedMedia", { features: [] })
})

const render = async () => {
  const toaster = createToaster()
  await act(async () =>
    mount(document.createElement("div")).render(
      <HapticsProvider>
        <Toaster toaster={toaster} />
      </HapticsProvider>
    )
  )
  return toaster
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

describe("Toaster", () => {
  it("vibrates once when a success toast mounts", async () => {
    const toaster = await render()
    const vibrate = vi.spyOn(navigator, "vibrate")
    try {
      await act(async () => {
        toaster.success("Invite sent")
      })
      assert.strictEqual(vibrate.mock.calls.length, 1)
    } finally {
      vibrate.mockRestore()
    }
  })

  it("closes from its close button", async () => {
    const toaster = await render()
    await act(async () => {
      toaster("Link copied")
    })
    await userEvent.click(document.querySelector<HTMLElement>("button[aria-label=Close]")!)
    await vi.waitFor(() => assert.isNull(document.querySelector("button[aria-label=Close]")))
  })

  it("swaps the icon without scaling or blurring under reduced motion", async () => {
    const query = matchMedia("(prefers-reduced-motion: reduce)")
    // Motion follows the media query's change event, which fires a task after the emulation lands.
    const changed = new Promise((resolve) => query.addEventListener("change", resolve, { once: true }))
    await cdp().send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }]
    })
    await changed
    const toaster = await render()
    let id = ""
    await act(async () => {
      id = toaster.loading("Saving")
    })

    await act(async () => {
      toaster.update(id, { title: "Saved", type: "success" })
    })
    await frame()
    await frame()
    const icon = getComputedStyle(document.querySelector<HTMLElement>(".bg-valid-solid")!)

    assert.deepStrictEqual([icon.transform, icon.filter], ["none", "none"])
  })
})
