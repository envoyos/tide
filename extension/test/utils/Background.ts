// The background's services, each store in a database of its own, with a pairing already made and `fetch` as tide.
import * as Effect from "effect/Effect"
import * as FetchHttpClient from "effect/http/FetchHttpClient"
import * as Layer from "effect/Layer"
import * as Redacted from "effect/Redacted"
import { Overlay } from "../../src/background/Overlay.ts"
import type { Queue } from "../../src/background/Queue.ts"
import { Recorder } from "../../src/background/Recorder.ts"
import { Tide } from "../../src/background/Tide.ts"
import { Uploader } from "../../src/background/Uploader.ts"
import { NO_STATE, type UploaderState, uploaderState } from "../../src/background/UploaderState.ts"
import { SettingsStore } from "../../src/platform/Settings.ts"
import { freshQueue } from "./TestQueue.ts"
import { freshArchive, freshTally } from "./TestStores.ts"

export const TOKEN = "tide_extension_test"
export const SERVER = "https://tide.example.test"

/** A device token as the uploader keeps it. */
export const tokenOf = (token: string) => Redacted.make(token, { label: "device token" })

/** Connection `a` to {@link SERVER}, in use. */
export const PAIRED: UploaderState = {
  ...NO_STATE,
  connections: { a: { serverUrl: SERVER, token: tokenOf(TOKEN) } },
  current: "a"
}

/** Runs `effect` with the background's services over uploader state `state`; `fetch` answers its calls to tide. */
export const withBackground = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
  fetch: typeof globalThis.fetch,
  {
    state = PAIRED,
    database = `tide-uploader-test-${crypto.randomUUID()}`,
    queue = freshQueue()
  }: {
    readonly state?: UploaderState
    readonly database?: string
    readonly queue?: Layer.Layer<Queue>
  } = {}
) =>
  Effect.gen(function*() {
    yield* Effect.scoped(Effect.flatMap(uploaderState(database), (store) => store.update(() => state)))
    return yield* effect.pipe(
      Effect.provide(
        Layer.merge(Recorder.layer, Overlay.layer).pipe(
          Layer.provideMerge(Layer.mergeAll(Uploader.layerAt(database), freshArchive(), freshTally())),
          Layer.provideMerge(Layer.mergeAll(queue, SettingsStore.layer, Tide.layer)),
          Layer.provide(FetchHttpClient.layer)
        )
      ),
      Effect.provideService(FetchHttpClient.Fetch, fetch)
    )
  })
