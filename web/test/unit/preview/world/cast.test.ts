import { assert, describe, it } from "@effect/vitest"

import { scenarioOf } from "../../../../src/preview/world/cast.ts"

describe("scenarioOf", () => {
  it.each([
    ["nothing asked: the synthetic workspace", "", "heavy"],
    ["the empty workspace by its id", "newPerson", "newPerson"],
    ["the empty workspace as a URL writes it", "new-person", "newPerson"],
    ["the empty workspace in any case", "NEWPERSON", "newPerson"],
    ["a name preview doesn't know: the synthetic workspace", "busy", "heavy"]
  ])("%s", (_, asked, scenario) => {
    assert.strictEqual(scenarioOf(asked), scenario)
  })
})
