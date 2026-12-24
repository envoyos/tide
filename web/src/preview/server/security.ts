/**
 * The mock API's cycles and captures groups: the world's cycles, capture health, and rebuilds that end at once having
 * read nothing.
 * @stability unstable
 * @since 0.0.1
 */
import { TideApi } from "@envoyos/tide-domain/Api"
import { Rebuild } from "@envoyos/tide-domain/capture/Rebuild"
import { RebuildId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import * as Layer from "effect/Layer"

import { previewId } from "../world/ids.ts"
import { captureHealthOf } from "../world/security.ts"
import { Preview } from "./Preview.ts"

const CyclesHandlers = HttpApiBuilder.group(
  TideApi,
  "cycles",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handle("list", ({ query }) => Effect.sync(() => preview.world.cycles.slice(0, query.limit ?? 20)))
  })
)

const CapturesHandlers = HttpApiBuilder.group(
  TideApi,
  "captures",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    // Preview has no stored captures: a run it starts ends at once, having read nothing.
    const runs: Array<Rebuild> = []
    const start = (kind: Rebuild["kind"], dryRun: boolean) =>
      Effect.sync(() => {
        const now = DateTime.makeUnsafe(Date.now())
        const run = new Rebuild({
          id: RebuildId.make(previewId("rebuild", runs.length + 1)),
          kind,
          dryRun,
          status: "done",
          selection: { from: null, to: null, belowVersion: null, statuses: [] },
          total: 0,
          done: 0,
          failed: 0,
          parserVersion: 1,
          report: dryRun ? { sampled: 0, failuresBefore: 0, failuresAfter: 0, tables: {} } : null,
          restore: kind === "restore" ? { objects: 0, present: 0, restored: 0, copied: 0, broken: 0 } : null,
          error: null,
          startedAt: now,
          finishedAt: now
        })

        runs.unshift(run)
        return run
      })

    return handlers
      .handle("health", () => Effect.sync(() => captureHealthOf(preview.world, Date.now())))
      .handle("rebuilds", () => Effect.sync(() => runs.slice(0, 20)))
      .handle("rebuild", ({ payload }) => start("rebuild", payload.dryRun))
      .handle("restore", () => start("restore", false))
  })
)

/**
 * The cycles and captures groups' handlers. Rebuild runs last only for the page.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const SecurityGroupsLive = Layer.mergeAll(CyclesHandlers, CapturesHandlers)
