// Where uploads stand, and every connection records were queued under with its device token. It lives in the
// extension's own IndexedDB, which the scripts tide runs in X's pages can't open: `chrome.storage.local`, which they
// can read, never holds a token.
import { committed, openDatabase, result } from "../platform/IndexedDb.ts"
import type { Connection as ConnectionState, Identity, UploadStatus } from "../protocol/Status.ts"
import type { Connection } from "./Tide.ts"

export interface UploaderState {
  /** Every connection records were queued under, by id; `current` is the one new records go to. */
  readonly connections: Record<string, Connection>
  readonly current: string | null
  /** Connections tide refused the token of: nothing is uploaded with them. */
  readonly rejected: ReadonlyArray<string>
  readonly connection: ConnectionState
  readonly identity: Identity | null
  readonly failures: number
  readonly retryAt: number | null
  readonly lastUpload: UploadStatus["lastUpload"]
  readonly lastError: UploadStatus["lastError"]
  /** After tide found a batch too large, the next batches hold at most this many records. */
  readonly batchRecords: number | null
  /** The batch tide failed on (not unreachable, not refused) the last time, and how many times in a row. */
  readonly failing: { readonly batchId: string; readonly times: number } | null
}

const NO_STATE: UploaderState = {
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

const stateOf = (stored: Partial<UploaderState> | undefined): UploaderState => ({ ...NO_STATE, ...stored })

/** The uploader's state in IndexedDB database `name` (`tide-uploader` in the extension; a fresh one per test). */
export const openUploaderState = async (name: string) => {
  const db = await openDatabase(name, 1, (db) => db.createObjectStore(STORE))
  const write = async (state: UploaderState) => {
    const transaction = db.transaction(STORE, "readwrite")
    transaction.objectStore(STORE).put(state, KEY)
    await committed(transaction)
  }
  return {
    read: async () =>
      stateOf(await result(db.transaction(STORE).objectStore(STORE).get(KEY)) as Partial<UploaderState> | undefined),
    write,
    close: () => db.close(),
    /**
     * Builds before this one kept this state, and the settings the current token, in `chrome.storage.local`: both move
     * here, so the queued records still go up with the token they were captured under.
     */
    moveFromStorage: async () => {
      const stored = await chrome.storage.local.get(["uploader", "settings"])
      const before = stored["uploader"] as Partial<UploaderState> | undefined
      const settings = stored["settings"] as { readonly token?: string | null } | undefined
      if (before === undefined && settings?.token === undefined) return
      if (before !== undefined) await write(stateOf(before))
      if (settings?.token !== undefined) {
        const { token, ...rest } = settings
        await chrome.storage.local.set({ settings: { ...rest, paired: token !== null } })
      }
      await chrome.storage.local.remove("uploader")
    }
  }
}
