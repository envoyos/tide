import { TideApi } from "@envoyos/tide-domain/Api"
import { ContextAnswer } from "@envoyos/tide-domain/api/MemoryApi"
import { Conflict } from "@envoyos/tide-domain/Errors"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import { requestOwner, requireScope } from "../auth/Authentication.ts"
import { Memory } from "./Memory.ts"
import { MemoryContext } from "./MemoryContext.ts"
import { MemoryReads } from "./MemoryReads.ts"

/**
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const MemoryHandlers = HttpApiBuilder.group(
  TideApi,
  "memory",
  Effect.fn(function*(handlers) {
    const memory = yield* Memory
    const memoryContext = yield* MemoryContext
    const reads = yield* MemoryReads
    const writer = Effect.zip(requireScope("write"), requestOwner)

    return handlers.handleAll({
      list: Effect.fn(function*({ query: { status, ...query } }) {
        const user = yield* requireScope("read")
        return yield* memory.list(user.id, { ...query, statuses: status })
      }),
      history: Effect.fn(function*({ query }) {
        const user = yield* requireScope("read")
        return yield* reads.history(user.id, query)
      }),
      context: Effect.fn(function*({ query }) {
        const user = yield* requireScope("read")
        const document = yield* memoryContext.context(user.id, query)
        return new ContextAnswer(document)
      }),
      get: Effect.fn(function*({ params }) {
        const user = yield* requireScope("read")
        return yield* memory.get(user.id, params.id)
      }),
      create: Effect.fn(function*({ payload }) {
        const [user, owner] = yield* writer
        return yield* memory.write(user.id, owner, payload)
      }),
      update: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* memory.edit(user.id, owner, params.id, payload)
      }),
      // Accepting is the owner's promotion of a proposal, or their retiring of an entry proposed for retiring.
      accept: Effect.fn(function*({ params }) {
        const [user, owner] = yield* writer
        const { entry } = yield* memory.get(user.id, params.id)
        // Neither refusal can reach the owner: only an agent needs signals to promote, or a reason to retire.
        if (entry.status === "proposed") {
          return yield* memory.promote(user.id, owner, params.id).pipe(Effect.catchTag("NotEnoughSignals", Effect.die))
        }
        if (entry.status === "active" && entry.retireProposal !== null) {
          return yield* memory.retire(user.id, owner, params.id, entry.retireProposal.why).pipe(
            Effect.catchTag("InvalidRequest", Effect.die)
          )
        }
        return yield* new Conflict({ reason: "statusNotAllowed" })
      }),
      reject: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* memory.reject(user.id, owner, params.id, payload.why)
      }),
      // The owner always retires outright: only an agent's retiring needs a why.
      retire: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* memory.retire(user.id, owner, params.id, payload.why).pipe(
          Effect.catchTag("InvalidRequest", Effect.die)
        )
      }),
      restore: Effect.fn(function*({ params }) {
        const [user, owner] = yield* writer
        return yield* memory.restore(user.id, owner, params.id)
      })
    })
  })
)
