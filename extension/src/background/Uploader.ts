// Uploading: queueing what the recorder stamped, uploading it in batches, checking the token, and where uploads
// stand. Its state lives in IndexedDB (`UploaderState`), so the service worker can stop at any time and pick up where
// it was.
import { EXTENSION_SCOPES } from "@envoyos/tide-domain/Auth"
import type { PairingCode } from "@envoyos/tide-domain/devices/Pairing"
import { numbers } from "@envoyos/tide-ui/format"
import * as Clock from "effect/Clock"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import type * as HttpClientError from "effect/http/HttpClientError"
import * as Layer from "effect/Layer"
import * as Random from "effect/Random"
import * as Redacted from "effect/Redacted"
import * as Ref from "effect/Ref"
import * as Semaphore from "effect/Semaphore"
import type { CaptureRecord } from "../capture/PageRecord.ts"
import { serverOrigin, type Settings, SettingsStore } from "../platform/Settings.ts"
import type { StorageError } from "../platform/StorageError.ts"
import type { Identity, PairOutcome, TestOutcome, UploadStatus } from "../protocol/Status.ts"
import { BATCH_LIMITS, QUEUE_LIMIT_BYTES, retryDelay } from "./Batches.ts"
import { type PendingBatch, Queue } from "./Queue.ts"
import { type Connection, Tide } from "./Tide.ts"
import { type UploaderState, uploaderState } from "./UploaderState.ts"

/** Uploading starts early once this much is queued, rather than waiting for the next alarm. */
const UPLOAD_EARLY_BYTES = 2_000_000

/** At most this many batches go up in one sync: the rest wait for the next alarm. */
const BATCHES_PER_SYNC = 20

/** A batch tide fails on this many times in a row is set aside, so the batches after it can go. */
const SET_ASIDE_AFTER = 5

// Tide, or the proxy in front of it, is down: not a failure of this batch, which waits as for no network.
const isUnreachable = (error: HttpClientError.HttpClientError) =>
  error.reason._tag === "TransportError" ||
  (error.reason._tag === "StatusCodeError" && [502, 503, 504].includes(error.reason.response.status))

// Compressing text held in memory has no failure of its own to report.
const gzip = (text: string) =>
  Effect.tryPromise(() =>
    new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()
  ).pipe(Effect.map((buffer) => new Uint8Array(buffer)), Effect.orDie)

// What of the settings the connection depends on: no other change asks tide about the token again.
const connectionPartOf = ({ offline, paired, serverUrl }: Settings) => `${paired} ${offline} ${serverUrl}`

export class Uploader extends Context.Service<Uploader, {
  /** Queues stamped records under the current connection; none without one. When it fails, none were queued. */
  readonly enqueue: (records: ReadonlyArray<CaptureRecord>) => Effect.Effect<void, StorageError>
  /** Uploads what is queued, unless offline; `force` ignores a pending retry delay (the popup's "Upload now"). */
  readonly sync: (force: boolean) => Effect.Effect<void, StorageError>
  /** Takes up the settings: a new server or token is a new connection, checked against tide at once unless offline. */
  readonly configure: (settings: Settings) => Effect.Effect<void, StorageError>
  /** Takes up settings that changed: as `configure`, when the change is one the connection depends on. */
  readonly follow: (settings: Settings) => Effect.Effect<void, StorageError>
  /** Redeems a pairing code at `serverUrl`: the token it gives becomes the connection, and what is queued goes up. */
  readonly pair: (serverUrl: string, code: PairingCode) => Effect.Effect<PairOutcome, StorageError>
  readonly status: Effect.Effect<UploadStatus, StorageError>
  /** The connection in use and whose it is, once tide took its token; `null` before, or once tide refused it. */
  readonly current: Effect.Effect<
    { readonly id: string; readonly connection: Connection; readonly identity: Identity } | null,
    StorageError
  >
}>()("@envoyos/tide-extension/Uploader") {
  /** The uploader, its state in IndexedDB database `name` (`tide-uploader` in the extension; a fresh one per test). */
  static readonly layerAt = (name: string) =>
    Layer.effect(
      Uploader,
      Effect.gen(function*() {
        const { read: readState, update } = yield* uploaderState(name)
        const settingsStore = yield* SettingsStore
        const configured = yield* Ref.make("")
        const queue = yield* Queue
        const tide = yield* Tide
        const syncing = yield* Semaphore.make(1)
        const manifest = chrome.runtime.getManifest()
        const version = manifest.version_name ?? manifest.version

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

        const check = Effect.fn("Uploader.check")(function*(id: string, connection: Connection) {
          const outcome = yield* test(connection)
          yield* update((state) =>
            state.current !== id ? state : {
              ...state,
              connection: outcome.connection,
              // Unreachable says nothing new about whose token it is: the last answer stands.
              identity: outcome.connection === "connected"
                ? outcome.identity
                : outcome.connection === "rejected"
                ? null
                : state.identity,
              rejected: outcome.connection === "rejected"
                ? [...new Set([...state.rejected, id])]
                : state.rejected.filter((rejected) => rejected !== id)
            }
          )
        })

        // A token pairing gave becomes the current connection: the one kept for that server and token, or a new one.
        const connect = (serverUrl: string, token: Redacted.Redacted<string>) =>
          update((state) => {
            const existing = Object.entries(state.connections).find(([, connection]) =>
              connection.serverUrl === serverUrl && Redacted.value(connection.token) === Redacted.value(token)
            )?.[0]
            const id = existing ?? crypto.randomUUID()
            return {
              ...state,
              connections: { ...state.connections, [id]: { serverUrl, token } },
              current: id,
              identity: id === state.current ? state.identity : null
            }
          })

        const configure = Effect.fn("Uploader.configure")(function*(settings: Settings) {
          yield* Ref.set(configured, connectionPartOf(settings))
          const { connections, current } = yield* update((state) => {
            const connection = state.current === null ? undefined : state.connections[state.current]
            return settings.paired && connection?.serverUrl === serverOrigin(settings.serverUrl)
              ? { ...state, connection: "checking", failures: 0, retryAt: null, lastError: null }
              : { ...state, current: null, connection: "none", identity: null }
          })
          const connection = current === null ? undefined : connections[current]
          // Offline sends nothing, not even this check: it runs when offline is turned off.
          if (current !== null && connection !== undefined && !settings.offline) yield* check(current, connection)
        })

        const follow = Effect.fn("Uploader.follow")(function*(settings: Settings) {
          if ((yield* Ref.get(configured)) !== connectionPartOf(settings)) yield* configure(settings)
        })

        const enqueue = Effect.fn("Uploader.enqueue")(function*(records: ReadonlyArray<CaptureRecord>) {
          const state = yield* readState
          if (state.current === null || records.length === 0) return
          yield* queue.add(state.current, records)
          // The records are kept by now: a failure from here on is the upload's, and the next alarm tries again.
          yield* queue.totals.pipe(
            Effect.flatMap(({ bytes }) => bytes >= UPLOAD_EARLY_BYTES ? sync(false) : Effect.void),
            Effect.catch((error) => Effect.logWarning("An early upload failed", error))
          )
        })

        // Uploads one batch and records what came of it; `false` when uploading should stop for now.
        const upload = Effect.fnUntraced(function*(batch: PendingBatch, state: UploaderState) {
          const connection = state.connections[batch.connection]
          const rejected = state.rejected.includes(batch.connection)
          // Records under a token tide refused, from before the next pairing, can never go up.
          if (
            connection === undefined || !Redacted.value(connection.token).startsWith("tide_extension_") ||
            (rejected && batch.connection !== state.current)
          ) {
            yield* queue.complete(batch.batchId)
            return true
          }
          if (rejected) return false

          const client = yield* tide.client(connection)
          const now = yield* Clock.currentTimeMillis
          const body = yield* gzip(
            JSON.stringify({ batchId: batch.batchId, extension: version, sentAt: now, records: batch.records })
          )
          return yield* client.ingest.upload({ payload: body }).pipe(
            Effect.flatMap((receipt) =>
              Effect.gen(function*() {
                yield* queue.complete(batch.batchId)
                yield* update((state) => ({
                  ...state,
                  failures: 0,
                  retryAt: null,
                  lastError: null,
                  batchRecords: null,
                  failing: null,
                  connection: batch.connection === state.current ? "connected" : state.connection,
                  lastUpload: { at: now, kept: receipt.kept }
                }))
                return true
              })
            ),
            Effect.catchTags({
              ClientOutdated: () =>
                refuse(batch.connection, "Update the extension and pair again with a code from Tide."),
              Unauthenticated: () =>
                refuse(batch.connection, "tide refused this device. Pair it again with a new code."),
              Forbidden: () =>
                refuse(batch.connection, "This device can't upload captures. Pair it again with a new code."),
              Conflict: () =>
                Effect.as(
                  fail("Free space in Tide and try uploading again.", "storageFull"),
                  false
                ),
              InvalidRequest: (error) =>
                // Too much in one batch: sent again in halves, as for a body over the limit.
                error.problem === "outOfRange" && batch.records.length > 1
                  ? Effect.as(halve(batch), true)
                  // A batch tide can't read never will be: it goes, so the ones after it can.
                  : Effect.as(
                    Effect.andThen(
                      queue.complete(batch.batchId),
                      update((state) => ({
                        ...state,
                        failures: 0,
                        retryAt: null,
                        lastError: { at: now, message: "tide couldn't read a batch, so it was dropped." }
                      }))
                    ),
                    true
                  ),
              PayloadTooLarge: () => Effect.as(halve(batch), true),
              RateLimited: (error) =>
                Effect.as(
                  fail(
                    "tide is taking fewer uploads for now.",
                    "rateLimited",
                    error.retryAfter
                  ),
                  false
                ),
              // Tide answered 2xx, so it stored the batch (once, by its id), in words this build can't read.
              SchemaError: () =>
                Effect.gen(function*() {
                  yield* queue.complete(batch.batchId)
                  yield* update((state) => ({
                    ...state,
                    failures: 0,
                    retryAt: null,
                    failing: null,
                    connection: batch.connection === state.current ? "connected" : state.connection,
                    lastError: {
                      at: now,
                      message: "Tide took an upload but answered in a newer way. Update the extension."
                    }
                  }))
                  return true
                }),
              Unavailable: () => Effect.as(fail("Can't reach tide."), false),
              HttpClientError: (error) =>
                isUnreachable(error)
                  ? Effect.as(fail("Can't reach tide."), false)
                  : Effect.as(failOn(batch), false),
              Internal: () => Effect.as(failOn(batch), false),
              NotFound: () => Effect.as(failOn(batch), false)
            })
          )
        })

        // Tide failed on the batch: it waits as after any failure, and after `SET_ASIDE_AFTER` in a row is set aside.
        const failOn = Effect.fnUntraced(function*(batch: PendingBatch) {
          const state = yield* readState
          const times = state.failing?.batchId === batch.batchId ? state.failing.times + 1 : 1
          const setAside = times >= SET_ASIDE_AFTER
          if (setAside) yield* queue.setAside(batch.batchId)
          yield* fail(
            setAside
              ? `Tide failed on ${
                numbers.number(batch.records.length)
              } captures ${times} times, so they were set aside. Upload now to send them again.`
              : "Tide couldn't take an upload.",
            "failing"
          )
          yield* update((state) => ({ ...state, failing: setAside ? null : { batchId: batch.batchId, times } }))
        })

        // The batch goes back to the queue, and the next ones hold half as many records.
        const halve = Effect.fnUntraced(function*(batch: PendingBatch) {
          yield* queue.release(batch.batchId)
          yield* update((state) => ({ ...state, batchRecords: Math.max(1, Math.floor(batch.records.length / 2)) }))
        })

        // `retryAfterSeconds`: how long tide asked to wait, when it said; never sooner than the usual backoff.
        const fail = Effect.fnUntraced(
          function*(
            message: string,
            connection: "unreachable" | "storageFull" | "rateLimited" | "failing" = "unreachable",
            retryAfterSeconds?: number
          ) {
            const now = yield* Clock.currentTimeMillis
            const random = yield* Random.next
            yield* update((state) => {
              const failures = state.failures + 1
              const delay = Math.max(retryDelay(failures, random), (retryAfterSeconds ?? 0) * 1000)
              return { ...state, failures, retryAt: now + delay, lastError: { at: now, message }, connection }
            })
          }
        )

        const refuse = Effect.fnUntraced(function*(connection: string, message: string) {
          const now = yield* Clock.currentTimeMillis
          const { current } = yield* update((state) => ({
            ...state,
            rejected: [...new Set([...state.rejected, connection])],
            ...(connection === state.current ? { connection: "rejected", identity: null } : {}),
            lastError: { at: now, message }
          }))
          return connection !== current
        })

        const sync = (force: boolean) =>
          syncing.withPermits(1)(Effect.gen(function*() {
            if ((yield* settingsStore.read).offline) return
            // "Upload now" is how a batch set aside is sent again.
            if (force) yield* queue.requeueSetAside
            yield* queue.trim(QUEUE_LIMIT_BYTES)
            const before = (yield* readState).lastUpload?.at
            for (let sent = 0; sent < BATCHES_PER_SYNC; sent++) {
              const state = yield* readState
              if (!force && state.retryAt !== null && state.retryAt > (yield* Clock.currentTimeMillis)) break
              const batch = yield* queue.next({ ...BATCH_LIMITS, records: state.batchRecords ?? BATCH_LIMITS.records })
              if (batch === undefined) break
              if (!(yield* upload(batch, state))) break
            }

            // An earlier pairing's token is kept only while records captured under it wait to go up.
            const paired = Object.keys((yield* readState).connections)
            const waiting = yield* queue.connections
            const state = yield* update((state) => {
              const forgotten = paired.filter((id) => id !== state.current && !waiting.has(id))
              return forgotten.length === 0 ? state : {
                ...state,
                connections: Object.fromEntries(
                  Object.entries(state.connections).filter(([id]) => !forgotten.includes(id))
                ),
                rejected: state.rejected.filter((id) => !forgotten.includes(id))
              }
            })

            // An upload can identify and verify the user's accounts: their standing is read again after one.
            const connection = state.current === null ? undefined : state.connections[state.current]
            if (state.lastUpload?.at !== before && connection !== undefined) yield* check(state.current!, connection)
          })).pipe(Effect.withSpan("Uploader.sync"))

        const status = Effect.gen(function*() {
          const state = yield* readState
          const totals = yield* queue.totals
          return {
            connection: state.connection,
            identity: state.identity,
            queued: { records: totals.records, bytes: totals.bytes },
            lastUpload: state.lastUpload,
            lastError: state.lastError,
            retryAt: state.retryAt,
            droppedOldest: totals.droppedOldest,
            setAside: totals.setAside
          } satisfies UploadStatus
        })

        const pair = Effect.fn("Uploader.pair")(function*(serverUrl: string, code: PairingCode) {
          const client = yield* tide.anonymous(serverUrl)
          const redeemed = yield* client.pairing.pair({ payload: { code } }).pipe(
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
          if (typeof redeemed !== "string") return redeemed
          // A token of a kind this build doesn't know.
          if (!redeemed.startsWith("tide_extension_")) return { outcome: "outdated" } satisfies PairOutcome

          yield* connect(serverUrl, Redacted.make(redeemed, { label: "device token" }))
          const settings = { ...(yield* settingsStore.read), serverUrl, paired: true }
          // Set first, so the change of settings that follows isn't taken up a second time.
          yield* Ref.set(configured, connectionPartOf(settings))
          yield* configure(yield* settingsStore.update({ serverUrl, paired: true }))
          yield* sync(true)
          return { outcome: "paired", identity: (yield* readState).identity } satisfies PairOutcome
        })

        const current = Effect.map(readState, (state) => {
          const connection = state.current === null ? undefined : state.connections[state.current]
          if (
            state.current === null || connection === undefined || state.identity === null ||
            state.connection === "rejected"
          ) return null
          return { id: state.current, connection, identity: state.identity }
        })

        return Uploader.of({ enqueue, sync, configure, follow, pair, status, current })
      })
    )

  static readonly layer = Uploader.layerAt("tide-uploader")
}
