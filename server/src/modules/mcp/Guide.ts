/**
 * The broker exposes read tools. Keep guidance versioned with the running Tide release.
 * @stability unstable
 * @since 0.0.1
 */
import { Effect, Schema } from "effect"

import { guides } from "./Content.ts"

/** @internal */
export const Guide = Schema.Struct({
  topic: Schema.Literals(["safety", "x-algorithm", "kinds", "tide-chat", "tide-cycle", "tide-weekly"])
})

/** @internal */
export const readGuide = Effect.fn("Tide.Mcp.guide")(function*(input: Schema.Json) {
  const { topic } = yield* Schema.decodeUnknownEffect(Guide, { onExcessProperty: "error" })(input)
  return guides[topic]
})
