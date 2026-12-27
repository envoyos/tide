// What tide says of a device token: whether it still takes one, and the one a pairing code gives.
import { EXTENSION_SCOPES } from "@envoyos/tide-domain/Auth"
import type { PairingCode } from "@envoyos/tide-domain/devices/Pairing"
import * as Effect from "effect/Effect"
import type { PairOutcome, TestOutcome } from "../protocol/Status.ts"
import { type Connection, Tide } from "./Tide.ts"

/** Why tide won't take a token, and what to do about it. */
export const REFUSED = {
  outdated: "This extension is older than your tide. Update it, then connect it again.",
  unknown: "tide no longer knows this browser. Connect it again.",
  scopes: "This browser may not upload captures. Connect it again."
} as const

/** `test` asks tide whose a connection's token is; `redeem` trades a pairing code for a token, or says why not. */
export const deviceToken = Effect.gen(function*() {
  const tide = yield* Tide

  const test = Effect.fn("Uploader.test")(function*(connection: Connection) {
    const client = yield* tide.client(connection)
    return yield* client.devices.me().pipe(
      Effect.map((identity): TestOutcome =>
        !EXTENSION_SCOPES.every((scope) => identity.device.scopes.includes(scope)) ?
          { connection: "rejected", message: REFUSED.scopes } :
          ({
            connection: "connected",
            identity: {
              userName: identity.user.name,
              deviceName: identity.device.name,
              scopes: identity.device.scopes,
              accounts: identity.accounts.map(({ handle, id, verified, xUserId }) => ({
                id,
                handle,
                verified,
                xUserId
              }))
            }
          })
      ),
      Effect.catchTags({
        ClientOutdated: () => Effect.succeed<TestOutcome>({ connection: "rejected", message: REFUSED.outdated }),
        Unauthenticated: () => Effect.succeed<TestOutcome>({ connection: "rejected", message: REFUSED.unknown }),
        Forbidden: () => Effect.succeed<TestOutcome>({ connection: "rejected", message: REFUSED.scopes })
      }),
      Effect.catch(() => Effect.succeed<TestOutcome>({ connection: "unreachable" }))
    )
  })

  const redeem = Effect.fn("Uploader.redeem")(function*(serverUrl: string, code: PairingCode) {
    const client = yield* tide.anonymous(serverUrl)
    return yield* client.pairing.pair({ payload: { code } }).pipe(
      Effect.map((device) => device.token),
      Effect.catchTags({
        ClientOutdated: () => Effect.succeed<PairOutcome>({ outcome: "outdated" }),
        NotFound: () => Effect.succeed<PairOutcome>({ outcome: "unknownCode" }),
        Conflict: () => Effect.succeed<PairOutcome>({ outcome: "deviceLimit" }),
        // Once an address has tried too many codes.
        RateLimited: () => Effect.succeed<PairOutcome>({ outcome: "tooManyTries" })
      }),
      Effect.catch(() => Effect.succeed<PairOutcome>({ outcome: "unreachable" }))
    )
  })

  return { redeem, test } as const
})
