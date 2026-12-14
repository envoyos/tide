import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { NoteDialog } from "../../../../src/tide/suggestions/note-dialog.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const render = async (onSave: (text: string) => void) => {
  const anchor = document.createElement("button")
  const root = mount(anchor)
  await act(async () =>
    root.render(<NoteDialog anchor={anchor} open onOpenChange={vi.fn()} previous={null} onSave={onSave} />)
  )
  const save = [...document.querySelectorAll("[role=dialog] button")]
    .find((element) => element.textContent?.trim() === "Save note") as HTMLButtonElement
  return { save, field: document.querySelector("[role=dialog] textarea")! }
}

describe("NoteDialog", () => {
  it("saves the trimmed note", async () => {
    const onSave = vi.fn()
    const { save, field } = await render(onSave)

    await userEvent.fill(field, "  Shorter hooks.  ")
    await userEvent.click(save)

    assert.deepStrictEqual(onSave.mock.calls, [["Shorter hooks."]])
  })

  it("won't save an empty note", async () => {
    const { save, field } = await render(vi.fn())

    await userEvent.fill(field, "   ")

    assert.isTrue(save.disabled)
  })
})
