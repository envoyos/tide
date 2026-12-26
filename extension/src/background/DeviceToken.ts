// What tide says of a device token: whether it still takes one, and the one a pairing code gives.
import { EXTENSION_SCOPES } from "@envoyos/tide-domain/Auth"
import type { PairingCode } from "@envoyos/tide-domain/devices/Pairing"
import * as Effect from "effect/Effect"
import type { PairOutcome, TestOutcome } from "../protocol/Status.ts"
import { type Connection, Tide } from "./Tide.ts"

/** `test` asks tide whose a connection's token is; `redeem` trades a pairing code for a token, or says why not. */
export const deviceToken = Effect.gen(function*() {
  const tide = yield* Tide

  const test = Effect.fn("Uploader.test")(function*(connection: Connection) {
    const client = yield* tide.client(connection)
    return yield* client.devices.me().pipe(
      Effect.map((identity): TestOutcome =>
        !EXTENSION_SCOPES.every((scope) => identity.device.scopes.includes(scope)) ?
          { connection: "rejected" } :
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
        ClientOutdated: () => Effect.succeed<TestOutcome>({ connection: "rejected" }),
        Unauthenticated: () => Effect.succeed<TestOutcome>({ connection: "rejected" }),
        Forbidden: () => Effect.succeed<TestOutcome>({ connection: "rejected" })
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
