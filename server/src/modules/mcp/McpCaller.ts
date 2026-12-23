import { type CycleId, DeviceId, type UserId } from "@envoyos/tide-domain/Ids"
import type { Origin } from "@envoyos/tide-domain/Origin"
import { ToolCaller } from "@envoyos/tide-domain/tools/Caller"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import { fromUUID } from "typeid-js"
import { Cycles } from "../cycles/Cycles.ts"
import { Users } from "../users/Users.ts"

/**
 * A product identity derived from the authenticated workspace client.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class McpCaller extends Context.Service<McpCaller, {
  readonly userId: UserId
  readonly deviceId: DeviceId
  readonly cycleId: CycleId | null
  readonly client: string
}>()("@envoyos/tide-server/McpCaller") {}

/**
 * The origin saved with each agent change.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const originOf = (caller: McpCaller["Service"]): Origin =>
  caller.cycleId === null
    ? { kind: "cycle", deviceId: caller.deviceId, client: caller.client }
    : { kind: "cycle", deviceId: caller.deviceId, cycleId: caller.cycleId, client: caller.client }

/**
 * A cycle belongs to one MCP client across sessions. No Tide device token is issued.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const callerContext = Effect.fn("Tide.Mcp.caller")(function*(owner: string, clientId: string) {
  const user = yield* (yield* Users).ensure(owner).pipe(Effect.orDie)
  const deviceId = DeviceId.make(fromUUID(clientId, "device"))
  const cycleId = yield* (yield* Cycles).current(user.id, deviceId)
  const client = "MCP " + clientId

  const caller = McpCaller.of({ userId: user.id, deviceId, cycleId, client })

  return Context.make(McpCaller, caller).pipe(Context.add(ToolCaller, {
    userId: caller.userId,
    origin: originOf(caller),
    // Each tool call is its own run with no session to remember reads, and a cycle reads X before it writes.
    untrustedBefore: () => Effect.succeed(true)
  }))
})
