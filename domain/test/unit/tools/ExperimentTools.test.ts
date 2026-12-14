import { assert, describe, it } from "@effect/vitest"
import { ExperimentStart } from "@envoyos/tide-domain/tools/ExperimentTools"
import * as Exit from "effect/Exit"
import * as Schema from "effect/Schema"

const decode = Schema.decodeUnknownExit(Schema.toCodecJson(ExperimentStart.parametersSchema))
const start = {
  account: "@sample123",
  question: "Do mornings beat evenings?",
  variable: "time",
  arms: [{ name: "Mornings", value: "morning" }, { name: "Evenings", value: "evening" }]
}

describe("tide_experiment_start", () => {
  it("takes time arms named by part of the day", () => {
    assert.isTrue(Exit.isSuccess(decode(start)))
  })

  it.each([
    ["a time arm that is no part of the day", { arms: [{ name: "Early", value: "9am" }, start.arms[1]] }],
    ["an untrimmed question", { question: " Do mornings beat evenings? " }]
  ])("refuses %s", (_name, change) => {
    assert.isTrue(Exit.isFailure(decode({ ...start, ...change })))
  })
})
