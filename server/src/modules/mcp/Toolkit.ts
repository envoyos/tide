import * as Toolkit from "effect/ai/Toolkit"
import * as Layer from "effect/Layer"

import { References } from "./References.ts"
import { CycleHandlers, CycleReads, CycleWrites } from "./tools/CycleHandlers.ts"
import { ExperimentHandlers, ExperimentWrites } from "./tools/ExperimentHandlers.ts"
import { MediaHandlers, MediaWrites } from "./tools/MediaHandlers.ts"
import { MemoryHandlers, MemoryReads, MemoryWrites } from "./tools/MemoryHandlers.ts"
import { ReadHandlers, ReadToolkit } from "./tools/ReadHandlers.ts"
import { SuggestionHandlers, SuggestionReads, SuggestionWrites } from "./tools/SuggestionHandlers.ts"

/**
 * Tools available to every native Tide client.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const ReadTools = Toolkit.merge(CycleReads, MemoryReads, ReadToolkit, SuggestionReads)

/**
 * Additional tools available only to native Tide clients with write access.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const WriteTools = Toolkit.merge(CycleWrites, MemoryWrites, SuggestionWrites, MediaWrites, ExperimentWrites)

/** @internal */
export const Handlers = Layer.mergeAll(
  CycleHandlers,
  MemoryHandlers,
  ReadHandlers,
  SuggestionHandlers,
  MediaHandlers,
  ExperimentHandlers
).pipe(
  Layer.provide(References.layer)
)
