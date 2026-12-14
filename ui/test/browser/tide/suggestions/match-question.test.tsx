import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { type MatchCandidate, MatchQuestion } from "../../../../src/tide/suggestions/match-question.tsx"
import { ACCOUNT, postCardOf, suggestionOf } from "../../../fixtures/suggestions.ts"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const FIRST = { card: postCardOf("101", "Typed errors are documentation!"), similarity: 0.9 }
const SECOND = { card: postCardOf("102", "Errors as documentation."), similarity: 0.6 }

const render = async (candidates: ReadonlyArray<MatchCandidate>) => {
  const onConfirm = vi.fn()
  const onReject = vi.fn()
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () =>
    root.render(
      <MatchQuestion
        suggestion={suggestionOf()}
        account={ACCOUNT}
        candidates={candidates}
        onConfirm={onConfirm}
        onReject={onReject}
      />
    )
  )
  const button = (name: string) =>
    [...host.querySelectorAll("button")].filter((element) => element.textContent?.trim() === name)
  return { onConfirm, onReject, button }
}

describe("MatchQuestion", () => {
  it("Yes confirms the candidate", async () => {
    const { onConfirm, button } = await render([FIRST])

    await userEvent.click(button("Yes")[0]!)

    assert.deepStrictEqual(onConfirm.mock.calls, [["101"]])
  })

  it("No rejects it", async () => {
    const { onReject, button } = await render([FIRST])

    await userEvent.click(button("No")[0]!)

    assert.deepStrictEqual(onReject.mock.calls, [["101"]])
  })

  it("Neither rejects both candidates", async () => {
    const { onReject, button } = await render([FIRST, SECOND])

    await userEvent.click(button("Neither")[0]!)

    assert.deepStrictEqual(onReject.mock.calls, [["101"], ["102"]])
  })
})
