/**
 * Runs the type check and the unit tests at once, since neither reads the other's output, and fails when either
 * fails. Both run to the end, so one failure never hides the other's.
 * @internal
 */
import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { Effect } from "effect"
import { ChildProcess, ChildProcessSpawner } from "effect/process"

Effect.gen(function*() {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  const scripts = ["typecheck", "test"]

  const codes = yield* Effect.forEach(
    scripts,
    (script) => spawner.exitCode(ChildProcess.make("pnpm", ["run", script], { stdout: "inherit", stderr: "inherit" })),
    { concurrency: "unbounded" }
  )

  const failed = scripts.filter((_, index) => codes[index] !== 0)
  if (failed.length > 0) return yield* Effect.fail("pnpm " + failed.join(" and ") + " failed")
}).pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain)
