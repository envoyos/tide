/**
 * What went wrong keeping something in this browser: in IndexedDB (captures, counts, the pairing) or in
 * `chrome.storage` (the settings).
 * @stability unstable
 * @since 0.0.1
 */
import * as Data from "effect/Data"

/**
 * A store in this browser failed. `diskFull` when there was no room to write; `unavailable` for anything else (a
 * damaged profile, a database the browser closed). A write that fails changed nothing, so it can be tried again.
 * @stability unstable
 * @category errors
 * @since 0.0.1
 */
export class StorageError extends Data.TaggedError("StorageError")<{
  /** The IndexedDB database, or `settings`. */
  readonly store: string
  readonly reason: "diskFull" | "unavailable"
  readonly cause: unknown
}> {
  /** The failure of `store` that `cause` tells of. */
  static of(store: string, cause: unknown): StorageError {
    const full = cause instanceof Error && cause.name === "QuotaExceededError"
    return new StorageError({ store, reason: full ? "diskFull" : "unavailable", cause })
  }
}
