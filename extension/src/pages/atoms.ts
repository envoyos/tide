/**
 * What the popup and the options page show and do: the settings, the status asked of the background every second, and
 * the actions that change them. Each action's atom holds its own failure, for the place it was started from to say.
 * @stability unstable
 * @since 0.0.1
 */
import * as Clock from "effect/Clock"
import * as Effect from "effect/Effect"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import * as Schedule from "effect/Schedule"
import * as Stream from "effect/Stream"
import { type SettingsChanges, SettingsStore } from "../platform/Settings.ts"
import { ask, BackgroundError } from "../protocol/Background.ts"
import type { Status } from "../protocol/Status.ts"

const settingsRuntime = Atom.runtime(SettingsStore.layer)

/**
 * The settings as stored, followed wherever they change.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const settingsAtom = settingsRuntime.atom(
  Stream.unwrap(Effect.map(SettingsStore, (store) => store.stream))
)

/**
 * The latest status and when it was read: "2 minutes ago" is said against `now`.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface StatusRead {
  readonly status: Status
  readonly now: number
}

const latestStatusAtom = Atom.make<AsyncResult.AsyncResult<StatusRead, BackgroundError>>(AsyncResult.initial())

const showStatus = Effect.fnUntraced(function*(status: Status) {
  yield* Atom.set(latestStatusAtom, AsyncResult.success({ status, now: yield* Clock.currentTimeMillis }))
})

// Chrome never answers what it gave the last build's background, just as an update takes over. Asking twice is safe.
const readStatus = ask({ type: "status" }).pipe(
  Effect.timeoutOrElse({
    duration: "2 seconds",
    orElse: () => Effect.fail(new BackgroundError({ reason: "unreachable" }))
  }),
  Effect.retry({ times: 1 })
)

// A failed read says so only before the first status: after it, the last one stays and the next second reads again.
const refreshStatus = readStatus.pipe(
  Effect.matchEffect({
    onSuccess: showStatus,
    onFailure: (error) =>
      Atom.update(latestStatusAtom, (latest) => AsyncResult.isSuccess(latest) ? latest : AsyncResult.fail(error))
  })
)

const statusPollAtom = Atom.make(Effect.repeat(refreshStatus, Schedule.spaced("1 second")))

/**
 * Where the extension stands, asked of the background every second while a page shows it.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const statusAtom = Atom.make((get) => {
  get(statusPollAtom)
  return get(latestStatusAtom)
})

/**
 * What a page needs before it can show anything: the settings and a first status.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const pageAtom = Atom.make((get) => AsyncResult.all({ settings: get(settingsAtom), read: get(statusAtom) }))

/**
 * Changes settings, then shows the status they give. One atom for each `place` with switches, so a change that wasn't
 * saved is said there. Changes made in quick succession are all saved.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const changeSettingsAtom = Atom.family((_place: "popup" | "overlay" | "capture" | "storage") =>
  settingsRuntime.fn(
    Effect.fnUntraced(function*(changes: SettingsChanges) {
      const store = yield* SettingsStore
      yield* store.update(changes)
      yield* refreshStatus
    }),
    // Without this, a second change would interrupt the first before it is stored.
    { concurrent: true }
  )
)

/**
 * Uploads what waits now.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const syncAtom = Atom.fn(() => Effect.flatMap(ask({ type: "sync" }), showStatus))

/**
 * Removes every capture kept on this computer.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const clearAtom = Atom.fn(() => Effect.flatMap(ask({ type: "clear" }), showStatus))

/**
 * Whether the popup shows the pairing form by choice, for another address or a new code. On a phone there may be no
 * options page to do it in.
 * @stability unstable
 * @category state
 * @since 0.0.1
 */
export const repairingAtom = Atom.make(false)

// The extension may call only the addresses it was given, so tide's is asked for before pairing. Where the browser
// can't ask (Orion may have no `permissions.request`, or it throws), pairing goes ahead and its answer says whether
// tide can be reached.
const allow = (origin: string): Effect.Effect<boolean> => {
  if (chrome.permissions?.request === undefined) return Effect.succeed(true)
  const { hostname, protocol } = new URL(origin)
  return Effect.tryPromise(() => chrome.permissions.request({ origins: [`${protocol}//${hostname}/*`] })).pipe(
    Effect.orElseSucceed(() => true)
  )
}

/**
 * Pairs with tide at `serverUrl` (an origin) and succeeds with what came of it; `notAllowed` when the person didn't let
 * the extension reach that address.
 *
 * Set it straight from the submit event. Browsers show the permission prompt only during the person's gesture, and a
 * mounted function atom runs up to its first wait before the setter returns: nothing here may wait before `allow`.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const pairAtom = Atom.fn(
  Effect.fnUntraced(function*({ code, serverUrl }: { readonly serverUrl: string; readonly code: string }) {
    if (!(yield* allow(serverUrl))) return "notAllowed" as const
    const { outcome } = yield* ask({ type: "pair", serverUrl, code })
    if (outcome === "paired") {
      yield* refreshStatus
      yield* Atom.set(repairingAtom, false)
    }
    return outcome
  })
)

/**
 * Opens the options page, or `url` in a new tab.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const openAtom = Atom.fn((to: { readonly url: string } | "options") =>
  Effect.tryPromise({
    try: (): Promise<unknown> => to === "options" ? chrome.runtime.openOptionsPage() : chrome.tabs.create(to),
    catch: (cause) => new BackgroundError({ reason: "failed", cause })
  })
)
