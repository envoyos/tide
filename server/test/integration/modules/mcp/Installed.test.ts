import { assert, layer } from "@effect/vitest"
import { JobFailed } from "@envoyos/runtime/Worker"
import { InstallationId, PrincipalId, RunId } from "@envoyos/sdk/Identifiers"
import { Effect } from "effect"
import { application } from "../../../../src/Application.ts"
import { runTool, tools } from "../../../../src/modules/mcp/Installed.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

layer(TestFeatures)("Installed tools", (it) => {
  it.effect("only the broker-approved tool and risk can run", () => Effect.gen(function*() {
    // The manifest decoder drops unknown keys, so check the tools survived into the decoded manifest.
    assert.deepStrictEqual(application.provides?.map(({ name }) => name), tools.map(({ name }) => name))
    const assignment = {
      id: RunId.make(crypto.randomUUID()),
      owner: PrincipalId.make(crypto.randomUUID()),
      generation: 1,
      installation: InstallationId.make(crypto.randomUUID()),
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

  it.effect("a memory written over MCP marks its evidence untrusted", () =>
    Effect.gen(function*() {
      const written = yield* runTool({
        id: RunId.make(crypto.randomUUID()),
        owner: PrincipalId.make(crypto.randomUUID()),
        generation: 1,
        installation: InstallationId.make(crypto.randomUUID()),
        job: "mcp.memory_write",
        version: 1,
        input: { scope: "you", kind: "fact", text: "Posts from Berlin.", source: "agent" },
        traceId: null,
        parentSpanId: null,
        deadline: 60000,
        tool: { tool: "tide.memory_write", write: true, client: crypto.randomUUID() }
      })

      assert.isFalse(written.failed)
      assert.deepStrictEqual(JSON.parse(written.text).evidence, [{ type: "message", untrusted: true }])
    }))

  it.effect("what a tool refuses reaches the agent with its reason", () =>
    Effect.gen(function*() {
      const start = {
        id: RunId.make(crypto.randomUUID()),
        owner: PrincipalId.make(crypto.randomUUID()),
        generation: 1,
        installation: InstallationId.make(crypto.randomUUID()),
        job: "mcp.cycle_start",
        version: 1,
        input: { trigger: "manual" },
        traceId: null,
        parentSpanId: null,
        deadline: 60000,
        tool: { tool: "tide.cycle_start", write: true, client: crypto.randomUUID() }
      }
      const { cycle } = JSON.parse((yield* runTool(start)).text)

      const refused = yield* Effect.flip(runTool(start))
      const unread = yield* Effect.flip(runTool({ ...start, input: { trigger: "never" } }))

      assert.deepStrictEqual(
        refused,
        new JobFailed({
          message: JSON.stringify({ _tag: "CycleRunning", cycleId: cycle.id, startedAt: cycle.startedAt })
        })
      )
      assert.strictEqual(unread._tag, "JobFailed")
    }))
})
