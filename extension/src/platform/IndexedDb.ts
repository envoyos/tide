/**
 * IndexedDB for the extension's stores: the upload queue, the uploader's state, the archive and the tally.
 *
 * What runs inside a transaction is Promise code on purpose. A transaction commits as soon as the browser is back in
 * its event loop with nothing asked of it, and an Effect fiber may yield to that loop between any two steps.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"
import type * as Scope from "effect/Scope"
import * as Semaphore from "effect/Semaphore"
import { StorageError } from "./StorageError.ts"

/**
 * One database. It opens on the first transaction, and again after the browser closed it or an open failed, so a
 * failure lasts only as long as its cause.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Database {
  /**
   * Runs `run` in one transaction over `stores` and succeeds once it commits. `run` may await only requests of that
   * transaction ({@link result}, {@link advance}). When it throws, a request fails or the effect is interrupted, the
   * transaction is undone as a whole.
   */
  readonly transact: <A>(
    stores: ReadonlyArray<string>,
    mode: IDBTransactionMode,
    run: (transaction: IDBTransaction) => Promise<A>
  ) => Effect.Effect<A, StorageError>
}

/**
 * What `request` returns, once it succeeds.
 * @stability unstable
 * @category requests
 * @since 0.0.1
 */
export const result = <A>(request: IDBRequest<A>) =>
  new Promise<A>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/**
 * Moves `cursor` to its next row; `null` after the last.
 * @stability unstable
 * @category requests
 * @since 0.0.1
 */
export const advance = (cursor: IDBCursorWithValue): Promise<IDBCursorWithValue | null> => {
  cursor.continue()
  return result(cursor.request as IDBRequest<IDBCursorWithValue | null>)
}

// Settles when `transaction` commits, or fails when it is undone.
const committed = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
  })

const undo = (transaction: IDBTransaction) => {
  try {
    transaction.abort()
  } catch {
    // Already committed or undone.
  }
}

const open = (name: string, version: number, upgrade: (db: IDBDatabase) => void) =>
  Effect.tryPromise({
    try: () => {
      const request = indexedDB.open(name, version)
      request.onupgradeneeded = () => upgrade(request.result)
      return result<IDBDatabase>(request)
    },
    catch: (cause) => StorageError.of(name, cause)
  })

/**
 * Database `name` at `version`, its stores created by `upgrade` when it is new or older. Closed with the scope.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const database = Effect.fnUntraced(function*(
  name: string,
  version: number,
  upgrade: (db: IDBDatabase) => void
): Effect.fn.Return<Database, never, Scope.Scope> {
  const opening = yield* Semaphore.make(1)
  let connection: IDBDatabase | undefined

  yield* Effect.addFinalizer(() => Effect.sync(() => connection?.close()))

  const connect = opening.withPermit(Effect.suspend(() =>
    connection === undefined
      ? Effect.tap(open(name, version, upgrade), (opened) =>
        Effect.sync(() => {
          const forget = () => {
            if (connection === opened) connection = undefined
          }
          opened.onclose = forget
          // A newer build is upgrading the database from another page: it waits until this connection closes.
          opened.onversionchange = () => {
            opened.close()
            forget()
          }
          connection = opened
        }))
      : Effect.succeed(connection)
  )).pipe(Effect.uninterruptible)

  return {
    transact: (stores, mode, run) =>
      Effect.flatMap(connect, (db) =>
        Effect.tryPromise({
          try: async (signal) => {
            const transaction = db.transaction([...stores], mode)
            signal.addEventListener("abort", () => undo(transaction), { once: true })
            try {
              const [value] = await Promise.all([run(transaction), committed(transaction)])
              return value
            } catch (error) {
              undo(transaction)
              throw transaction.error ?? error
            }
          },
          catch: (cause) => {
            // The browser closed the connection without saying so: the next transaction opens a new one.
            if (cause instanceof Error && cause.name === "InvalidStateError" && connection === db) {
              db.close()
              connection = undefined
            }
            return StorageError.of(name, cause)
          }
        }))
  }
})
