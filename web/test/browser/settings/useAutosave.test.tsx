import { afterEach, describe, expect, it } from "@effect/vitest"
import { act } from "react"
import { page, userEvent } from "vitest/browser"

import { useAutosave } from "../../../src/features/settings/hooks/useAutosave.ts"
import { mount, unmountAll } from "../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

function NameField(
  { saved, save }: { readonly saved: string; readonly save: (value: string) => Promise<string | null> }
) {
  const { value, change, flush, problem } = useAutosave(saved, save, 10)
  return (
    <>
      <input aria-label="Name" value={value} onChange={(event) => change(event.currentTarget.value)} onBlur={flush} />
      <button type="button">Elsewhere</button>
      {problem && <p role="alert">{problem}</p>}
    </>
  )
}

const render = async (saved: string, save: (value: string) => Promise<string | null>) => {
  const root = mount(document.createElement("div"))
  const show = (next: string) => act(async () => root.render(<NameField saved={next} save={save} />))
  await show(saved)
  return show
}

const field = page.getByRole("textbox", { name: "Name" })

describe("useAutosave", () => {
  it("a save that throws: says so, and the next edit still saves", async () => {
    const sent: Array<string> = []
    await render("Ana", async (value) => {
      sent.push(value)
      if (sent.length === 1) throw new Error("bad date")
      return null
    })

    await userEvent.fill(field, "Ana B")
    await expect.element(page.getByRole("alert")).toHaveTextContent("Couldn’t save this change.")
    await userEvent.fill(field, "Ana Bo")

    await expect.poll(() => sent).toStrictEqual(["Ana B", "Ana Bo"])
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument()
  })

  it("a change from elsewhere: shows once the field is left, and waits while it is being typed in", async () => {
    const sent: Array<string> = []
    const show = await render("Ana", async (value) => {
      sent.push(value)
      return null
    })

    await userEvent.fill(field, "Ana B")
    await expect.poll(() => sent).toStrictEqual(["Ana B"])
    await show("Ana from the phone")
    await expect.element(field).toHaveValue("Ana B")

    await userEvent.click(page.getByRole("button", { name: "Elsewhere" }))
    await show("Ana B")
    await show("Ana from the phone")
    await expect.element(field).toHaveValue("Ana from the phone")
  })
})
