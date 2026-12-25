/**
 * What the person sets in the popup and the options page, kept in `chrome.storage.local`: where tide is, whether this
 * browser is paired, what to capture, what stays on this computer, and what tide shows inside X. The background reads
 * them for every record and upload; the overlay for what it shows. The scripts in X's pages can read them, so the
 * device token is never here: the background keeps it (`background/UploaderState.ts`).
 * @stability unstable
 * @since 0.0.1
 */
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Queue from "effect/Queue"
import * as Schema from "effect/Schema"
import * as Stream from "effect/Stream"
import { StorageError } from "./StorageError.ts"

const KEEP_MS = { off: 0, "1d": 86_400_000, "7d": 7 * 86_400_000, "30d": 30 * 86_400_000 } as const

/**
 * How long captures stay on this computer, whether or not they uploaded.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const KeepLocal = Schema.Literals(["off", "1d", "7d", "30d"])

/**
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export type KeepLocal = typeof KeepLocal.Type

/**
 * How long `keepLocal` keeps captures, in ms (0: none are kept).
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const keepMsOf = (keepLocal: KeepLocal): number => KEEP_MS[keepLocal]

const flag = (byDefault: boolean) => Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(byDefault)))

/**
 * What tide shows inside X: `on` for any of it, then each piece.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const OverlaySettings = Schema.Struct({
  on: flag(true),
  /** A dot on posts tide suggested answering, or that answered one. */
  dots: flag(true),
  /** Ask tide on every post. */
  ask: flag(true),
  /** Check with tide in X's composer. */
  check: flag(true),
  /** Circle, reply rule and waiting on profiles and hover cards. */
  badges: flag(true)
})

/**
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export type OverlaySettings = typeof OverlaySettings.Type

/**
 * The extension's settings. Anything never set takes its default.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const Settings = Schema.Struct({
  /** The Tide origin used for pairing and capture. */
  serverUrl: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed(""))),
  /** Whether pairing gave a device token (`ingest`, `read` and `ask`). */
  paired: flag(false),
  /** Nothing is captured while paused. */
  paused: flag(false),
  /** Posts on screen, clicks, pages opened and videos played (`seen`, `ui` and `nav` records). */
  captureInterface: flag(true),
  /** The account's analytics pages. */
  captureAnalytics: flag(true),
  /** Nothing is uploaded or sent while offline; every capture stays on this computer until cleared. */
  offline: flag(false),
  /** Off unless chosen: uploads keep a copy in Tide, and a second one here takes disk for little. */
  keepLocal: KeepLocal.pipe(Schema.withDecodingDefaultKey(Effect.succeed("off" as const))),
  /** Off entirely while offline: it would send post ids to tide. */
  overlay: OverlaySettings.pipe(Schema.withDecodingDefaultKey(Effect.succeed({})))
})

/**
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export type Settings = typeof Settings.Type

/**
 * Some settings to change: the rest, and the overlay's other pieces, stay as they are.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SettingsChanges extends Partial<Omit<Settings, "overlay">> {
  readonly overlay?: Partial<OverlaySettings>
}

/**
 * The settings before anything is set.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const DEFAULT_SETTINGS: Settings = Schema.decodeUnknownSync(Settings)({})

const KEY = "settings"

// Settings this build can't read (another build's, a damaged profile) hold capture back until the person sets them
// again: the defaults alone would resume a capture they may have paused.
const settingsOf = (stored: unknown): Settings => {
  const decoded = Schema.decodeUnknownResult(Settings)(stored ?? {})
  return decoded._tag === "Success" ? decoded.success : { ...DEFAULT_SETTINGS, paused: true }
}

/**
 * Calls `listener` with the settings after each change, until the returned function is called. The background registers
 * it as it starts: Chrome wakes it only for listeners added at once. Everything else reads `SettingsStore.stream`.
 * @stability unstable
 * @category events
 * @since 0.0.1
 */
export const onSettingsChanged = (listener: (settings: Settings) => void): () => void => {
  const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === "local" && changes[KEY] !== undefined) listener(settingsOf(changes[KEY].newValue))
  }
  // `chrome.storage.onChanged` with the area's name, not `storage.local.onChanged`, which Orion and older browsers lack.
  chrome.storage.onChanged.addListener(changed)
  return () => chrome.storage.onChanged.removeListener(changed)
}

const read = Effect.tryPromise({
  try: async () => settingsOf((await chrome.storage.local.get(KEY))[KEY]),
  catch: (cause) => StorageError.of(KEY, cause)
})

/**
 * The settings, shared by the background, the popup, the options page and the overlay.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class SettingsStore extends Context.Service<SettingsStore, {
  readonly read: Effect.Effect<Settings, StorageError>
  /** Changes some settings and succeeds with all of them as stored. */
  readonly update: (changes: SettingsChanges) => Effect.Effect<Settings, StorageError>
  /** The settings now, then after each change, wherever it was made. */
  readonly stream: Stream.Stream<Settings, StorageError>
}>()("@envoyos/tide-extension/Settings") {
  static readonly layer = Layer.succeed(
    SettingsStore,
    SettingsStore.of({
      read,
      update: Effect.fn("Settings.update")(function*(changes: SettingsChanges) {
        return yield* Effect.tryPromise({
          // The popup, the options page and the background can all write: the lock spans them, so none undoes another.
          try: (signal) =>
            navigator.locks.request("tide-settings", { signal }, async () => {
              const before = settingsOf((await chrome.storage.local.get(KEY))[KEY])
              const settings: Settings = {
                ...before,
                ...changes,
                overlay: { ...before.overlay, ...changes.overlay }
              }
              await chrome.storage.local.set({ [KEY]: settings })
              return settings
            }),
          catch: (cause) => StorageError.of(KEY, cause)
        })
      }),
      stream: Stream.callback<Settings, StorageError>((queue) =>
        Effect.gen(function*() {
          // Listening before reading: a change in between is not missed.
          yield* Effect.acquireRelease(
            Effect.sync(() => onSettingsChanged((settings) => Queue.offerUnsafe(queue, settings))),
            (stop) => Effect.sync(stop)
          )
          yield* Queue.offer(queue, yield* read)
        })
      )
    })
  )
}

/**
 * Removes what builds before 0.1.0-beta.3 kept where X's pages can read it: the device token, in the settings and in the
 * uploader's state. Nothing of it is used: the person pairs again.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const eraseOldTokens = Effect.gen(function*() {
  yield* Effect.tryPromise({
    try: () => chrome.storage.local.remove("uploader"),
    catch: (cause) => StorageError.of(KEY, cause)
  })
  // Storing the settings again keeps only what this build knows of.
  yield* (yield* SettingsStore).update({})
})

/**
 * `url` as an origin tide can be reached at, or `undefined` when it isn't an HTTPS address.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const serverOrigin = (url: string): string | undefined => {
  if (!URL.canParse(url.trim())) return undefined
  const parsed = new URL(url.trim())
  return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.origin : undefined
}
