/**
 * A suggestion as the world keeps it: the suggestion and its history of moves.
 * @stability unstable
 * @since 0.0.1
 */
import type { DeviceId } from "@envoyos/tide-domain/Ids"
import type { SuggestionEvent } from "@envoyos/tide-domain/suggestions/Events"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"

import { previewId } from "./ids.ts"

/**
 * A suggestion as the world keeps it, with its history of moves.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SuggestionRecord {
  readonly suggestion: Suggestion
  readonly events: ReadonlyArray<SuggestionEvent>
}

/**
 * The agent connected over MCP, which writes some of the suggestions.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const AGENT_DEVICE = previewId("device", 1) as DeviceId
