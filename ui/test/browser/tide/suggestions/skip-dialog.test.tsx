import { afterEach, assert, describe, expect, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { SkipDialog } from "../../../../src/tide/suggestions/skip-dialog.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const render = async (
  onSkip: (feedback: unknown) => boolean | PromiseLike<boolean> = vi.fn(() => true),
  onOpenChange = vi.fn()
) => {
  const anchor = document.createElement("button")
  const root = mount(anchor)
  await act(async () => root.render(<SkipDialog anchor={anchor} open onOpenChange={onOpenChange} onSkip={onSkip} />))
  const button = (name: string) =>
    [...document.querySelectorAll("[role=dialog] button")].find((element) => element.textContent?.trim() === name)!
  return { button }
}

describe("SkipDialog", () => {
  it("offers the reasons in order", async () => {
    await render()

    assert.deepStrictEqual(
      [...document.querySelectorAll("[role=dialog] fieldset button")].map((element) => element.textContent?.trim()),
      [
        "Not my voice",
        "Wrong topic",
        "Wrong person",
        "Too late",
        "Already done",
        "Too salesy",
        "Too long",
        "Factually wrong",
        "Not now",
        "Other"
      ]
    )
  })

  it("two reasons and words: both, the reasons in the chips' order", async () => {
    const onSkip = vi.fn(() => true)
    const { button } = await render(onSkip)

    await userEvent.click(button("Too salesy"))
    await userEvent.click(button("Not my voice"))
    await userEvent.fill(document.querySelector("[role=dialog] textarea")!, "  I'd never say that.  ")
    await userEvent.click(button("Skip"))

    assert.deepStrictEqual(onSkip.mock.calls, [[{ reasons: ["notMyVoice", "tooSalesy"], note: "I'd never say that." }]])
  })

  it("a reason picked twice: unpicked", async () => {
    const onSkip = vi.fn(() => true)
    const { button } = await render(onSkip)

    await userEvent.click(button("Wrong topic"))
    await userEvent.click(button("Wrong topic"))
    await userEvent.click(button("Skip"))

    assert.deepStrictEqual(onSkip.mock.calls, [[{ reasons: [] }]])
  })

  it("nothing picked: a quick skip", async () => {
    const onSkip = vi.fn(() => true)
    const { button } = await render(onSkip)

    await userEvent.click(button("Skip"))

    assert.deepStrictEqual(onSkip.mock.calls, [[{ reasons: [] }]])
  })

  it("a skip the caller refuses stays open with the reasons and words, and can be tried again", async () => {
    const onOpenChange = vi.fn()
    const onSkip = vi.fn(() => Promise.resolve(false))
    const { button } = await render(onSkip, onOpenChange)
    const field = document.querySelector<HTMLTextAreaElement>("[role=dialog] textarea")!

    await userEvent.click(button("Too long"))
    await userEvent.fill(field, "Half as long.")
    await userEvent.click(button("Skip"))

    await expect.poll(() => onSkip.mock.calls.length).toBe(1)
    assert.deepStrictEqual(
      [button("Too long").getAttribute("aria-pressed"), field.value, (button("Skip") as HTMLButtonElement).disabled],
      ["true", "Half as long.", false]
    )
    assert.deepStrictEqual(onOpenChange.mock.calls, [])
  })
})
