import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"
import { page, userEvent } from "vitest/browser"

import { AlertDialog, AlertDialogContent, AlertDialogHoldAction, AlertDialogTitle } from "../../src/alert-dialog.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const render = async () => {
  let confirmed = 0
  const confirm = () => {
    confirmed += 1
  }
  await act(async () =>
    mount(document.createElement("div")).render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle>Erase everything?</AlertDialogTitle>
          <AlertDialogHoldAction onConfirm={confirm} />
        </AlertDialogContent>
      </AlertDialog>
    )
  )
  const hold = document.querySelector<HTMLButtonElement>("[data-phase]")!
  const status = () => document.querySelector("[role=status]")?.textContent
  return { hold, status, confirmed: () => confirmed }
}

describe("AlertDialogHoldAction", () => {
  it("confirms on a second click from assistive technology, not the first", async () => {
    const { hold, status, confirmed } = await render()

    // A screen reader's or voice control's click has no pointer behind it, so its click count is 0.
    await act(async () => hold.click())
    const armed = {
      confirmed: confirmed(),
      named: page.getByRole("button", { name: "Press again to confirm" }).query() === hold,
      status: status()
    }
    await act(async () => hold.click())

    assert.deepStrictEqual(
      [armed, confirmed(), status()],
      [{ confirmed: 0, named: true, status: "Press again to confirm" }, 1, "Done"]
    )
  })

  it("disarms when focus leaves", async () => {
    const { hold } = await render()

    hold.focus()
    await act(async () => hold.click())
    await act(async () => hold.blur())

    assert.strictEqual(hold.dataset.phase, "idle")
  })

  it("ignores a quick pointer tap or key press", async () => {
    const { hold, confirmed } = await render()

    await userEvent.click(hold)
    hold.focus()
    await userEvent.keyboard("{Enter}")
    await userEvent.keyboard(" ")

    assert.deepStrictEqual([confirmed(), hold.dataset.phase], [0, "idle"])
  })
})
