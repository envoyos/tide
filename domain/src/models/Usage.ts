/**
 * Normalize provider token counts for conversation history. The gateway owns pricing.
 * @stability unstable
 * @since 0.0.1
 */
import type * as Response from "effect/ai/Response"
import * as Schema from "effect/Schema"

/**
 * Tokens one model call used: input read at full price, output, and cache reads and writes.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const TokenUsage = Schema.Struct({
  inputTokens: Schema.Int,
  outputTokens: Schema.Int,
  cacheReadTokens: Schema.Int,
  cacheWriteTokens: Schema.Int
}).annotate({ identifier: "@envoyos/tide-domain/models/Usage/TokenUsage" })

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type TokenUsage = typeof TokenUsage.Type

/**
 * `effect/ai`'s usage as tide counts it: uncached input (the total less cache reads and writes when the provider
 * leaves it out), output, cache reads and cache writes.
 *
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const tokenUsage = (usage: Response.Usage): TokenUsage => {
  const cacheReadTokens = usage.inputTokens.cacheRead ?? 0
  const cacheWriteTokens = usage.inputTokens.cacheWrite ?? 0
  return {
    inputTokens: usage.inputTokens.uncached ??
      Math.max(0, (usage.inputTokens.total ?? 0) - cacheReadTokens - cacheWriteTokens),
    outputTokens: usage.outputTokens.total ?? 0,
    cacheReadTokens,
    cacheWriteTokens
  }
}
