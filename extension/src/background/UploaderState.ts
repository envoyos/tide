/**
 * Where uploads stand, and every connection records were queued under with its device token. It lives in the
 * extension's own IndexedDB, which the scripts tide runs in X's pages can't open: `chrome.storage.local`, which they
 * can read, never holds a token.
 * @stability unstable
 * @since 0.0.1
 */
import { Scope } from "@envoyos/tide-domain/Auth"
import { AccountId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import type * as EffectScope from "effect/Scope"
import { database, result } from "../platform/IndexedDb.ts"
import type { StorageError } from "../platform/StorageError.ts"
import { Connection } from "./Tide.ts"

const Identity = Schema.Struct({
  userName: Schema.String,
  deviceName: Schema.String,
  scopes: Schema.Array(Scope),
  accounts: Schema.Array(Schema.Struct({
    id: AccountId,
    handle: Schema.String,
    xUserId: Schema.NullOr(Schema.String),
    verified: Schema.Boolean
  }))
})

/**
 * The uploader's state. Read from the store it is checked, and encoded again to be stored.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const UploaderState = Schema.Struct({
  /** Every connection records were queued under, by id; `current` is the one new records go to. */
  connections: Schema.Record(Schema.String, Connection),
  current: Schema.NullOr(Schema.String),
  /** Connections tide refused the token of: nothing is uploaded with them. */
  rejected: Schema.Array(Schema.String),
  connection: Schema.Literals([
    "storageFull",
    "rateLimited",
    "failing",
    "none",
    "checking",
    "connected",
    "rejected",
    "unreachable"
  ]),
  identity: Schema.NullOr(Identity),
  failures: Schema.Int,
  retryAt: Schema.NullOr(Schema.Number),
  lastUpload: Schema.NullOr(Schema.Struct({ at: Schema.Number, kept: Schema.Int })),
  lastError: Schema.NullOr(Schema.Struct({ at: Schema.Number, message: Schema.String })),
  /** After tide found a batch too large, the next batches hold at most this many records. */
  batchRecords: Schema.NullOr(Schema.Int),
  /** The batch tide failed on (not unreachable, not refused) the last time, and how many times in a row. */
  failing: Schema.NullOr(Schema.Struct({ batchId: Schema.String, times: Schema.Int }))
})

/**
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export type UploaderState = typeof UploaderState.Type

/**
 * The state before anything was paired.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const NO_STATE: UploaderState = {
  connections: {},
  current: null,
  rejected: [],
  connection: "none",
  identity: null,
  failures: 0,
  retryAt: null,
  lastUpload: null,
  lastError: null,
  batchRecords: null,
  failing: null
}

const STORE = "state"
const KEY = "uploader"

const encode = Schema.encodeSync(UploaderState)
const decode = Schema.decodeUnknownResult(UploaderState)

// Nothing stored, or a state this build can't read: as before pairing, and the person pairs again.
const stateOf = (stored: unknown): UploaderState => {
  const decoded = decode(stored)
  return decoded._tag === "Success" ? decoded.success : NO_STATE
}

/**
 * Reads and changes the state. A change reads and writes in one transaction, so an upload, a pairing and a settings
 * change at the same time never undo each other.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface UploaderStateStore {
  readonly read: Effect.Effect<UploaderState, StorageError>
  /** Applies `change` to the state as it is now and succeeds with the outcome. */
  readonly update: (change: (state: UploaderState) => UploaderState) => Effect.Effect<UploaderState, StorageError>
}

/**
 * The uploader's state in IndexedDB database `name` (`tide-uploader` in the extension; a fresh one per test).
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const uploaderState = Effect.fnUntraced(function*(
  name: string
): Effect.fn.Return<UploaderStateStore, never, EffectScope.Scope> {
  const { transact } = yield* database(name, 1, (db) => db.createObjectStore(STORE))

  return {
    read: transact(
      [STORE],
      "readonly",
      async (transaction) => stateOf(await result(transaction.objectStore(STORE).get(KEY)))
    ),
    update: (change) =>
      transact([STORE], "readwrite", async (transaction) => {
        const store = transaction.objectStore(STORE)
        const state = change(stateOf(await result(store.get(KEY))))
        store.put(encode(state), KEY)
        return state
      })
  }
})
