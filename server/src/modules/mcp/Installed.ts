/**
 * Register the same domain contracts used by Ask on the installation's MCP broker.
 * @stability unstable
 * @since 0.0.1
 */
import { type Assignment, make } from "@envoyos/sdk/Jobs"
import { Forbidden } from "@envoyos/tide-domain/Errors"
import { TideTools, TOOL_NAMES, WRITE_TOOLS } from "@envoyos/tide-domain/tools/Toolkit"
import { Effect, JsonSchema, Option, Schema, SchemaRepresentation, Stream } from "effect"
import { Toolkit } from "effect/ai"

import { Guide, readGuide } from "./Guide.ts"
import { callerContext } from "./McpCaller.ts"
import { Handlers, ReadTools, WriteTools } from "./Toolkit.ts"

/**
 * The operations Tide provides to the owner's MCP clients. MCP names each one `tide.<name>`.
 * @internal
 */
export const tools = [
  ...TOOL_NAMES.map((key) => {
    const name = key.slice("tide_".length)

    return {
      name,
      version: 1,
      job: "mcp." + name,
      title: name[0].toUpperCase() + name.slice(1).replaceAll("_", " "),
      audiences: ["mcp" as const],
      description: TideTools[key].description?.replaceAll("tide_", "tide.").replace(
        "tide://guide/kinds",
        "tide.guide (topic kinds)"
      ) ?? name,
      risk: WRITE_TOOLS.includes(key) ? "write" as const : "read" as const
    }
  }),
  {
    name: "guide",
    version: 1,
    job: "mcp.guide",
    title: "Guide",
    audiences: ["mcp" as const],
    risk: "read" as const,
    description: "Read safety first. Load a Tide skill, X ranking guidance or suggestion draft fields by topic."
  }
]

/** @internal */
export const toolJobs = tools.map(({ job, risk }, index) => {
  const parameters = job === "mcp.guide" ? Guide : TideTools[TOOL_NAMES[index]].parametersSchema
  const { schema, definitions } = Schema.toJsonSchemaDocument(parameters)

  // The broker never executes publisher regular expressions. The local handler validates the full schema.
  const input = SchemaRepresentation.fromJsonSchemaDocument(
    JsonSchema.fromSchemaDraft2020_12({ ...schema, $defs: definitions }),
    { patterns: "ignore" }
  )

  return make({
    name: job,
    version: 1,
    timeout: 300000,
    attempts: risk === "write" ? 1 : 3,
    concurrency: 2,
    capabilities: ["mcp.tools"],
    optionalCapabilities: risk === "write" ?
      [
        "notifications.send",
        "telegram.commands",
        "intelligence.use",
        "storage.objects.read",
        "storage.objects.write",
        "storage.objects.reserve",
        "storage.objects.publish",
        "storage.objects.delete"
      ] :
      [],
    input,
    output: Schema.Struct({ text: Schema.String, failed: Schema.Boolean })
  })
})

const catalogue = Toolkit.merge(ReadTools, WriteTools)

/**
 * Trust only the client and risk the broker bound to the approved run.
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const runTool = Effect.fn("Tide.Mcp.run")(function*(assignment: typeof Assignment.Type) {
  const { tool, owner, input, id } = assignment
  const index = tools.findIndex(({ job }) => job === assignment.job)
  const entry = tools[index]

  if (!entry || !tool || tool.tool !== "tide." + entry.name || tool.write !== (entry.risk === "write")) {
    return yield* new Forbidden({ reason: "missingScope" })
  }

  if (entry.name === "guide") return { text: yield* readGuide(input), failed: false }

  const caller = yield* callerContext(owner, tool.client)
  const toolkit = yield* catalogue.pipe(Effect.provide(Handlers))
  const result = yield* toolkit.handle(TOOL_NAMES[index], input, id, { onExcessProperty: "error" }).pipe(
    Effect.flatMap(Stream.runLast),
    Effect.provide(caller)
  )
  if (Option.isNone(result) || result.value.preliminary) return yield* new Forbidden({ reason: "missingScope" })

  const { encodedResult, isFailure } = result.value
  return { text: typeof encodedResult === "string" ? encodedResult : JSON.stringify(encodedResult), failed: isFailure }
})
