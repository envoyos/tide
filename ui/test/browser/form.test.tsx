import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { Form, FormSummary } from "../../src/form.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

describe("FormSummary", () => {
  // role="alert" already implies an assertive live region; adding aria-live makes some readers announce twice.
  it("announces through its alert role alone", async () => {
    await act(async () =>
      mount(document.createElement("div")).render(
        <Form>
          <FormSummary />
        </Form>
      )
    )
    const summary = document.querySelector("[role=alert]")

    assert.deepStrictEqual([summary !== null, summary?.hasAttribute("aria-live")], [true, false])
  })
})
