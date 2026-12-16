import { RebuildId, type UserId } from "@envoyos/tide-domain/Ids"
import { Duration, Effect } from "effect"
import { fromUUID } from "typeid-js"
import { Rebuilds } from "./Rebuilds.ts"

/**
 * Each claim reads at most 25 records. The saved cursor survives a lost handoff.
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const rebuildBatch = Effect.fn("Tide.rebuildBatch")(function*(user: UserId, rebuild: string, start: number) {
  const service = yield* Rebuilds
  const id = RebuildId.make(fromUUID(rebuild, "rebuild"))
  const plan = yield* service.get(user, id)
  if (!plan || plan.status !== "running" || start !== plan.done) return
  if (plan.dryRun) yield* service.dryRun(user, id)
  else yield* service.runSlice(user, id, start, 25, Duration.millis(20))
})
