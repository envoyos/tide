import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { DraftPreview } from "../../../../src/tide/suggestions/draft-preview.tsx"
import { ACCOUNT } from "../../../fixtures/suggestions.ts"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const AGENTS = { kind: "post", text: "The agent's words." } as const
const YOURS = { kind: "post", text: "My own words." } as const

describe("DraftPreview", () => {
  it("shows the owner's version first and the agent's on request", async () => {
    const host = document.createElement("div")
    const root = mount(host)
    await act(async () =>
      root.render(
        <DraftPreview
          kind="post"
          account={ACCOUNT}
          draft={AGENTS}
          yourDraft={YOURS}
        />
      )
    )
    const first = host.textContent

    await userEvent.click([...host.querySelectorAll("button")].find((element) => element.textContent === "Agent's")!)

    assert.deepStrictEqual(
      [
        first?.includes("My own words."),
        first?.includes("The agent's words."),
        host.textContent?.includes("The agent's words.")
      ],
      [true, false, true]
    )
  })
})
