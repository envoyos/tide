/**
 * Verify the ordered SQL history separately from applying it with a migrator credential.
 * @stability unstable
 * @since 0.0.1
 */
import { Effect, FileSystem } from "effect"

/** @internal */
export const history = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const root = "server/drizzle"
  const names = (yield* fs.readDirectory(root)).filter((name) => /^\d{14}_/.test(name)).sort()
  return yield* Effect.forEach(
    names,
    (name, index) =>
      fs.readFileString(root + "/" + name + "/migration.sql").pipe(Effect.map((sql) => ({ version: index + 1, sql })))
  )
})
