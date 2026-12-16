import { assert, layer } from "@effect/vitest"
import { Tools } from "@envoyos/sdk/Tools"
import { Effect, Schema } from "effect"
import { runTool, tools } from "../../../../src/modules/mcp/Installed.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

layer(TestFeatures)("Installed tools", (it) => {
  it.effect("only the broker-approved tool and risk can run", () => Effect.gen(function*() {
    assert.isTrue(Schema.is(Tools)(tools))
    const assignment = {
      id: crypto.randomUUID(),
      owner: crypto.randomUUID(),
      generation: 1,
      installation: crypto.randomUUID(),
      installationRevision: 1,
      restoreGeneration: 1,
      operationKey: "key",
      inputDigest: "digest",
      job: "mcp.memory_list",
      version: 1,
      input: {},
      traceId: null,
      parentSpanId: null,
      deadline: 60000
    }
    const tool = { tool: "tide.memory_list", write: false, client: crypto.randomUUID() }
    assert.strictEqual((yield* Effect.flip(runTool(assignment)))._tag, "Forbidden")
    assert.strictEqual(
      (yield* Effect.flip(runTool({ ...assignment, tool: { ...tool, write: true } })))._tag,
      "Forbidden"
    )
    // Another approved tool of the same risk is no grant for this job.
    assert.strictEqual(
      (yield* Effect.flip(runTool({ ...assignment, tool: { ...tool, tool: "tide.guide" } })))._tag,
      "Forbidden"
    )
    const guide = yield* runTool({
      ...assignment,
      job: "mcp.guide",
      input: { topic: "safety" },
      tool: { ...tool, tool: "tide.guide" }
    })
    assert.include(guide.text, "Nothing acts on X")
    const answer = yield* runTool({ ...assignment, tool })
    assert.isFalse(answer.failed)
    assert.include(answer.text, "[]")
  }))
})
