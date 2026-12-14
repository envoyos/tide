/**
 * The broker exposes read tools. Keep guidance versioned with the running Tide release.
 * @stability unstable
 * @since 0.0.1
 */
import { NodeFileSystem } from "@effect/platform-node"
import { KIND_GUIDE } from "@envoyos/tide-domain/suggestions/Kinds"
import { Effect, FileSystem, Schema } from "effect"
import { fileURLToPath } from "node:url"

/** @internal */
export const Guide = Schema.Struct({
  topic: Schema.Literals(["safety", "x-algorithm", "kinds", "tide-chat", "tide-cycle", "tide-weekly"])
})

/** @internal */
export const readGuide = Effect.fn("Tide.Mcp.guide")(function*(input: Schema.Json) {
  const { topic } = yield* Schema.decodeUnknownEffect(Guide, { onExcessProperty: "error" })(input)
  if (topic === "kinds") return Object.entries(KIND_GUIDE).map(([kind, guide]) => "- " + kind + ": " + guide).join("\n")

  const path = topic === "safety" || topic === "x-algorithm" ?
    "../../../assets/rules/" + topic + ".md" :
    "../../../../skills/" + topic + "/SKILL.md"
  return yield* (yield* FileSystem.FileSystem).readFileString(fileURLToPath(new URL(path, import.meta.url)))
}, Effect.provide(NodeFileSystem.layer))
