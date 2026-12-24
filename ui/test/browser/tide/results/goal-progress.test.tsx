import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { GoalProgress } from "../../../../src/tide/results/goal-progress.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const neededOf = async (neededPerDay: number) => {
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () =>
    root.render(
      <GoalProgress current={900} target={1000} done={0.9} by="Feb 28" neededPerDay={neededPerDay} onTrack />
    )
  )
  return host.querySelector("p")?.lastElementChild?.textContent
}

describe("GoalProgress", () => {
  it("says what to gain each day as a sentence", async () => {
    assert.strictEqual(await neededOf(0.4), "Gain 1 follower a day to reach it")
    assert.strictEqual(await neededOf(2.1), "Gain 3 followers a day to reach it")
  })
})
