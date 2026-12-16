/**
 * Verify the ordered SQL history separately from applying it with a migrator credential.
 * @stability unstable
 * @since 0.0.1
 */
import { migration } from "@envoyos/runtime/Outbox"
import { Effect, FileSystem } from "effect"
import { inventory } from "./RestoreInventory.ts"

/** @internal */
export const history = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const root = "server/drizzle"
  const names = (yield* fs.readDirectory(root)).filter((name) => /^\d{14}_/.test(name)).sort()
  const steps = yield* Effect.forEach(
    names,
    (name, index) =>
      fs.readFileString(root + "/" + name + "/migration.sql").pipe(
        Effect.map((sql) => ({
          version: index + 1,
          sql: index === 0 ? [sql, migration, inventory].join("\n--> statement-breakpoint\n") : sql
        }))
      )
  )
  return steps
})
