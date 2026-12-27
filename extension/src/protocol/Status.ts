// What the popup and the options page show: whether tide accepts the token and whose it is, what is queued and
// uploaded, what is kept on this computer, and what was captured today for each X account.
import type { Scope } from "@envoyos/tide-domain/Auth"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import type { KeepLocal } from "../platform/Settings.ts"
import type { AccountToday } from "./Counts.ts"

/** One of the tide user's X accounts, as `GET /tide/devices/me` names it. */
export interface KnownAccount {
  readonly id: AccountId
  readonly handle: string
  readonly xUserId: string | null
  readonly verified: boolean
}

/**
 * Whether tide takes the token: none set, being checked, accepted, refused, tide couldn't be reached, its storage is
 * full, it asked the extension to upload less for now, or it failed on an upload it was sent.
 */
export type Connection =
  | "storageFull"
  | "rateLimited"
  | "failing"
  | "none"
  | "checking"
  | "connected"
  | "rejected"
  | "unreachable"

/** Whose token it is: the tide user's name, the device's, what the device may do, and their X accounts. */
export interface Identity {
  readonly userName: string
  readonly deviceName: string
  readonly scopes: ReadonlyArray<Scope>
  readonly accounts: ReadonlyArray<KnownAccount>
}

/** Where uploads stand. */
export interface UploadStatus {
  readonly connection: Connection
  readonly identity: Identity | null
  readonly queued: { readonly records: number; readonly bytes: number }
  readonly lastUpload: { readonly at: number; readonly kept: number } | null
  /** The last failure, as a sentence ("Can't reach tide."). */
  readonly lastError: { readonly at: number; readonly message: string } | null
  /** When the next upload is tried after a failure; `null` when none failed. */
  readonly retryAt: number | null
  /** Records dropped because the queue grew past its limit (tide unreachable for days). */
  readonly droppedOldest: number
  /** Records in batches tide kept failing on, set aside until "Upload now" sends them again. */
  readonly setAside: number
}

export interface Status extends UploadStatus {
  readonly paused: boolean
  readonly offline: boolean
  readonly keepLocal: KeepLocal
  /** What is kept on this computer (`archive/Archive.ts`). */
  readonly kept: { readonly records: number; readonly bytes: number }
  /** Today's counts per X account, most first. */
  readonly today: ReadonlyArray<AccountToday>
  /** Every X account a page showed the handle of, for choosing one to download. */
  readonly handles: ReadonlyArray<{ readonly viewerId: string; readonly handle: string }>
  /** Why the last capture couldn't be stored on this computer; `null` once one is stored again. */
  readonly captureFailure: "diskFull" | "unavailable" | null
}

/** What testing a connection came to: tide's answer for that address and token. */
export type TestOutcome =
  | { readonly connection: "connected"; readonly identity: Identity }
  | { readonly connection: "rejected"; readonly message: string }
  | { readonly connection: "unreachable" }

/** Pairing is the only way to connect a device. */
export const needsPairing = (status: Pick<Status, "connection">): boolean =>
  status.connection === "none" || status.connection === "rejected"

/** What pairing with a code came to. */
export type PairOutcome =
  | { readonly outcome: "paired"; readonly identity: Identity | null }
  | { readonly outcome: "outdated" | "unknownCode" | "deviceLimit" | "tooManyTries" | "unreachable" }
