/**
 * What tide's Settings hands the extension to connect with: its own address and a one-time code, in the hash of
 * `connect.html`, which reaches no server.
 * @stability unstable
 * @since 0.0.1
 */
import { type PairingCode, pairingCodeOf } from "@envoyos/tide-domain/devices/Pairing"
import * as Option from "effect/Option"
import { serverOrigin } from "../../platform/Settings.ts"

/**
 * An address to connect to and the code it gave.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Invitation {
  readonly serverUrl: string
  readonly code: PairingCode
}

/**
 * The invitation in `hash`, or `null` when it holds no HTTPS address or no code: any site can open the page.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const invitationOf = (hash: string): Invitation | null => {
  const given = new URLSearchParams(hash.slice(1))
  const serverUrl = serverOrigin(given.get("address") ?? "")
  const code = Option.getOrNull(pairingCodeOf(given.get("code") ?? ""))
  return serverUrl === undefined || code === null ? null : { serverUrl, code }
}
