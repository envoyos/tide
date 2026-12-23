import { afterEach, assert, describe, expect, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { NoteDialog } from "../../../../src/tide/suggestions/note-dialog.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const render = async (onSave: (text: string) => boolean | PromiseLike<boolean>, onOpenChange = vi.fn()) => {
  const anchor = document.createElement("button")
  const root = mount(anchor)
  await act(async () =>
    root.render(<NoteDialog anchor={anchor} open onOpenChange={onOpenChange} previous={null} onSave={onSave} />)
  )
  const save = [...document.querySelectorAll("[role=dialog] button")]
    .find((element) => element.textContent?.trim() === "Save note") as HTMLButtonElement
  return { save, field: document.querySelector("[role=dialog] textarea")! }
}

describe("NoteDialog", () => {
  it("saves the trimmed note", async () => {
    const onSave = vi.fn(() => true)
    const { save, field } = await render(onSave)

    await userEvent.fill(field, "  Shorter hooks.  ")
    await userEvent.click(save)

    assert.deepStrictEqual(onSave.mock.calls, [["Shorter hooks."]])
  })

  it("won't save an empty note", async () => {
    const { save, field } = await render(vi.fn(() => true))

    await userEvent.fill(field, "   ")

    assert.isTrue(save.disabled)
  })

  it("a save that fails stays open with the note, says so, and can be tried again", async () => {
    const onOpenChange = vi.fn()
    const onSave = vi.fn(() => Promise.reject(new Error("offline")))
    const { save, field } = await render(onSave, onOpenChange)

    await userEvent.fill(field, "Shorter hooks.")
    await userEvent.click(save)

    await expect.poll(() => document.querySelector("[role=dialog] [role=alert]")?.textContent).toBe(
      "That didn't go through. Try again."
    )
    assert.deepStrictEqual(
      [(field as HTMLTextAreaElement).value, save.disabled, onOpenChange.mock.calls],
      ["Shorter hooks.", false, []]
    )
  })
})
