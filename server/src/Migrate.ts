/**
 * Apply Tide's SQL migrations using its own database credential.
 * @stability unstable
 * @since 0.0.1
 */
import { NodeServices } from "@effect/platform-node"
import { database, migrate } from "@envoyos/runtime/Database"
import { Effect } from "effect"

import { history } from "./Migrations.ts"

/** @internal */
export const migrations = history.pipe(
  Effect.flatMap((steps) => migrate("tide", steps)),
  Effect.tap((count) => Effect.logInfo("Applied migrations", count)),
  Effect.provide(database),
  Effect.provide(NodeServices.layer)
)
