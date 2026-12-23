import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { Button } from "../../src/button.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

describe("Button", () => {
  it("does not submit its form while loading", async () => {
    let submitted = 0
    const submit = (event: React.FormEvent) => {
      event.preventDefault()
      submitted += 1
    }
    const host = document.createElement("div")
    await act(async () =>
      mount(host).render(
        <form onSubmit={submit}>
          <Button type="submit" loading>Make the token</Button>
        </form>
      )
    )
    const button = host.querySelector("button")!

    // Playwright refuses to click an aria-disabled element, but a user's double click still lands on it.
    await act(async () => button.click())

    assert.deepStrictEqual([submitted, button.getAttribute("aria-disabled")], [0, "true"])
  })
})
