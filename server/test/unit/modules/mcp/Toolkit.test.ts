import { assert, describe, it } from "@effect/vitest"
import { riskOf, TideTools, TOOL_NAMES } from "@envoyos/tide-domain/tools/Toolkit"

import { ReadTools, WriteTools } from "../../../../src/modules/mcp/Toolkit.ts"

describe("MCP tool risk", () => {
  it("each tool's declared risk matches the scope that grants it", () => {
    const granted = Object.fromEntries([
      ...Object.keys(ReadTools.tools).map((name) => [name, "read"]),
      ...Object.keys(WriteTools.tools).map((name) => [name, "write"])
    ])

    assert.deepStrictEqual(Object.fromEntries(TOOL_NAMES.map((name) => [name, riskOf(TideTools[name])])), granted)
  })
})
