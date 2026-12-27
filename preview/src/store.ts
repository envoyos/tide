/**
 * The made-up world one preview tab runs on, kept in memory: the mock API reads and changes it, the panel toggles it,
 * and both tell the app what changed through live events. Every change to the world (a suggestion accepted in the app,
 * a toggle in the panel) is a named action saved in the tab's session storage and played again after a reload, so a
 * refresh keeps the state being reviewed.
 * @stability unstable
 * @since 0.0.1
 */
import type { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"

import { forgetBlobs } from "./blobs.ts"
import type { ScenarioId } from "./world/cast.ts"
import { workspace } from "./world/workspace.ts"
import { newPersonWorld, type World } from "./world/World.ts"

/**
 * How the mock answers a part of the API: as usual, slowly, never (stuck loading), or with a network error.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type NetworkMode = "normal" | "slow" | "loading" | "error"

/**
 * How the live stream behaves: connected, dropped (reconnecting), refused as outdated, or refused as signed out.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type LiveMode = "connected" | "dropped" | "outdated" | "signedOut"

/**
 * An action: a named change to the world with its arguments, saved so a reload plays it again.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Action {
  readonly name: string
  readonly args: ReadonlyArray<string | number | boolean | null>
}

/**
 * An action as saved: with the world's id counter when it played. A reload sets the counter back before playing it,
 * so the action makes the same ids again whatever the tab drew between actions, and a later action finds them.
 */
interface SavedAction extends Action {
  readonly counter: number
}

type Apply = (world: World, ...args: Action["args"]) => ReadonlyArray<LiveEvent> | void

/**
 * Reads the time an action was made at from its argument, in Unix milliseconds. Actions saved before they carried their
 * time play at the reload's time.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const actionTime = (at: Action["args"][number] | undefined): number => typeof at === "number" ? at : Date.now()

/**
 * An action's definition: its name and what it does to the world.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ActionDef {
  readonly name: string
  readonly apply: Apply
  /** The server tells the app nothing of this change (an Ask turn, a new device): the app reads it again itself. */
  readonly quiet: boolean
}

/**
 * A function that makes saved {@link Action}s of itself, with its definition for the store's registry.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface DefinedAction {
  (...args: Action["args"]): Action
  readonly def: ActionDef
}

/**
 * Defines an action: a change to the world, returning the live events that tell the app. With none, the live stream
 * restarts so every live query reads, unless the action is `quiet`. List it in `ACTIONS` (`actions.ts`) for the store
 * to play it again after a reload.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const defineAction = (name: string, apply: Apply, options?: { readonly quiet: boolean }): DefinedAction =>
  Object.assign((...args: Action["args"]): Action => ({ name, args }), {
    def: { name, apply, quiet: options?.quiet ?? false }
  })

const ACTIONS_KEY = "tide:preview:actions"

// Where the ids actions make start: past every scenario's own, so a scenario that grows between dev sessions never
// gives a saved action's ids to its own records.
const ACTION_IDS = 10_000_000

const SETTINGS_KEY = "tide:preview:settings"

/**
 * The panel's switches for the tab, kept in session storage. A reset of the tab's changes keeps them.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Settings {
  network: Record<string, NetworkMode>
  live: LiveMode
  /** Every suggestion move is refused with a conflict, so the screens' rollback shows. */
  refuseMoves: boolean
  storageFull: boolean
  /** A new suggestion arrives on its own every half minute. */
  drip: boolean
  /** The server's models used the day's budget: Ask and Suggestions say so up front, and Ask answers with its words. */
  outOfBudget: boolean
  /** Every Ask turn fails part way. */
  askFails: boolean
  /** Simulate missing provider access or an unassigned drafting role. */
  draftingOff: boolean
  modelsOff: boolean
  /** Draft reviews are off on the server: the Review dialog says so and refuses approvals. */
  reviewsOff: boolean
  /** The browser has the extension, so Settings, Extension offers to connect it. */
  extensionInstalled: boolean
}

const DEFAULT_SETTINGS: Omit<Settings, "network"> = {
  live: "connected",
  storageFull: false,
  refuseMoves: false,
  drip: false,
  outOfBudget: false,
  askFails: false,
  draftingOff: false,
  modelsOff: false,
  reviewsOff: false,
  extensionInstalled: true
}

const readJson = <A>(key: string, fallback: A): A => {
  try {
    const text = sessionStorage.getItem(key)
    return text === null ? fallback : JSON.parse(text) as A
  } catch {
    return fallback
  }
}

const isSaved = (action: unknown): action is SavedAction => {
  if (typeof action !== "object" || action === null) return false

  const { name, args, counter } = action as Partial<SavedAction>
  return typeof name === "string" && Array.isArray(args) && typeof counter === "number"
}

/**
 * The preview tab's world and settings. It builds the scenario and plays the saved actions in order; the first that
 * fails is dropped with every one after it, and the world is built again from those that played.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class PreviewStore {
  readonly scenario: ScenarioId
  world: World
  settings: Settings
  /**
   * Saved changes that no longer play (made by an older preview, or unreadable): how many were dropped so the tab
   * starts (the first that failed and every one after it), and why the first failed. The panel offers a reset.
   */
  readonly dropped: { readonly count: number; readonly reason: string } | null
  #actions: Array<SavedAction>
  #definitions: ReadonlyMap<string, ActionDef>
  #reload: () => void
  #listeners = new Set<() => void>()
  #liveListeners = new Set<(event: LiveEvent | "bounce") => void>()
  #version = 0

  constructor(
    scenario: ScenarioId,
    definitions: ReadonlyArray<ActionDef>,
    now = Date.now(),
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
    reload = () => window.location.reload()
  ) {
    this.#definitions = new Map(definitions.map((definition) => [definition.name, definition]))
    this.#reload = reload
    this.scenario = scenario

    const build = () => {
      const world = scenario === "newPerson" ?
        newPersonWorld(now, timeZone) :
        workspace(now, timeZone, (world, account, kind, at) => {
          this.#definitions.get("arriveSuggestion")?.apply(world, account, kind, at)
        })

      world.counter = ACTION_IDS
      return world
    }

    // Settings saved before a setting existed read it as its default.
    this.settings = { ...DEFAULT_SETTINGS, network: {}, ...readJson<Partial<Settings>>(SETTINGS_KEY, {}) }
    const saved = readJson<unknown>(ACTIONS_KEY, [])
    const actions: ReadonlyArray<unknown> = Array.isArray(saved) ? saved : [saved]

    this.world = build()
    const { played, reason } = this.#play(actions)
    this.#actions = actions.slice(0, played) as Array<SavedAction>
    this.dropped = played === actions.length ? null : { count: actions.length - played, reason }
    if (this.dropped === null) return

    // The change that failed may have made part of itself: the world is built again from the ones that played.
    this.world = build()
    this.#play(this.#actions)
    sessionStorage.setItem(ACTIONS_KEY, JSON.stringify(this.#actions))
  }

  // Plays saved actions in order until one is unreadable, unknown or throws: how many played, and why the next didn't.
  #play(actions: ReadonlyArray<unknown>): { readonly played: number; readonly reason: string } {
    for (const [played, action] of actions.entries()) {
      if (!isSaved(action)) return { played, reason: "It can't be read." }

      const definition = this.#definitions.get(action.name)
      if (definition === undefined) return { played, reason: `Preview has no "${action.name}" change any more.` }

      try {
        this.world.counter = action.counter
        definition.apply(this.world, ...action.args)
      } catch (error) {
        return { played, reason: `"${action.name}" failed: ${error instanceof Error ? error.message : String(error)}` }
      }
    }

    return { played: actions.length, reason: "" }
  }

  /** Plays an action, saves it for reloads and tells the app what changed. */
  act(action: Action) {
    const definition = this.#definitions.get(action.name)
    if (definition === undefined) throw new Error(`No preview action "${action.name}"`)

    const counter = this.world.counter
    const events = definition.apply(this.world, ...action.args) ?? []

    this.#actions.push({ ...action, counter })
    sessionStorage.setItem(ACTIONS_KEY, JSON.stringify(this.#actions))

    // A change no live event names (an account added, settings) restarts the stream instead: every live query reads.
    if (events.length === 0 && !definition.quiet) this.bounce()
    for (const event of events) this.emit(event)
    this.#changed()
  }

  /** Changes the world for this tab only, without saving the change: what a reload need not bring back. */
  update(change: (world: World) => void) {
    change(this.world)
    this.#changed()
  }

  /** Forgets every action and image and starts the scenario again. */
  reset() {
    sessionStorage.removeItem(ACTIONS_KEY)
    return forgetBlobs().then(() => this.#reload())
  }

  set<K extends Exclude<keyof Settings, "network">>(key: K, value: Settings[K]) {
    this.settings[key] = value
    this.#saveSettings()

    // The stream reconnects, so it reads the new mode and every live query reads again.
    if (key === "live") this.bounce()
  }

  setNetwork(area: string, mode: NetworkMode) {
    if (mode === "normal") delete this.settings.network[area]
    else this.settings.network[area] = mode

    this.#saveSettings()
  }

  /** Sends a live event to the app, as the server's stream would. */
  emit(event: LiveEvent) {
    for (const listener of this.#liveListeners) listener(event)
  }

  /** Ends every live stream: the app reconnects and reads every live query again. */
  bounce() {
    for (const listener of this.#liveListeners) listener("bounce")
  }

  onLive(listener: (event: LiveEvent | "bounce") => void): () => void {
    this.#liveListeners.add(listener)
    return () => this.#liveListeners.delete(listener)
  }

  /** For the panel: re-render when anything changes. */
  subscribe = (listener: () => void): () => void => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  version = (): number => this.#version

  get actions(): ReadonlyArray<Action> {
    return this.#actions
  }

  #saveSettings() {
    sessionStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings))
    this.#changed()
  }

  #changed() {
    this.#version++
    for (const listener of this.#listeners) listener()
  }
}

let current: PreviewStore | undefined

/**
 * Reads the tab's store, made once by `install`. Throws when preview mode isn't installed.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const previewStore = (): PreviewStore => {
  if (current === undefined) throw new Error("Preview mode isn't installed")

  return current
}

/**
 * Makes the tab's store and keeps it as the one `previewStore` reads; `reload` starts the page again after a reset (the
 * page's own reload, but in tests).
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const createPreviewStore = (
  scenario: ScenarioId,
  definitions: ReadonlyArray<ActionDef>,
  reload?: () => void
): PreviewStore => {
  current = new PreviewStore(
    scenario,
    definitions,
    Date.now(),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    reload
  )

  return current
}
