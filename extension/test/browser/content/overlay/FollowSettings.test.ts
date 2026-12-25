import { afterEach, assert, beforeEach, it, vi } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { followSettings } from "../../../../src/content/overlay/FollowSettings.ts"
import { TIDE_HOST } from "../../../../src/content/PostDom.ts"
import { SettingsStore } from "../../../../src/platform/Settings.ts"
import home from "../../../fixtures/x/home.html?raw"

const page = document.createElement("div")
const path = location.href
beforeEach(() => {
  history.replaceState(null, "", "/home")
  page.innerHTML = home
  document.body.append(page)
})
afterEach(() => {
  vi.unstubAllGlobals()
  page.remove()
  history.replaceState(null, "", path)
})

const eventually = (check: () => void) => Effect.promise(() => vi.waitFor(check))
const hosts = () => page.querySelectorAll(`[${TIDE_HOST}]`)
const reloadButton = () =>
  [...document.querySelectorAll("button")].find((button) => button.textContent === "Reload X to reconnect tide")

const extension = (get: () => Promise<unknown>) => ({
  runtime: { id: "tide" },
  storage: { local: { get }, onChanged: { addListener: () => undefined, removeListener: () => undefined } }
})

it.effect(
  "replaces the overlay with a reload once the extension is gone",
  Effect.fnUntraced(function*() {
    vi.stubGlobal("chrome", extension(async () => ({ settings: { paired: true } })))
    yield* Effect.forkScoped(Effect.provide(followSettings, SettingsStore.layer))
    yield* eventually(() => assert.isAbove(hosts().length, 0))
    yield* TestClock.adjust("2 seconds")
    assert.isUndefined(reloadButton())

    // Chrome leaves an orphaned script with neither the runtime's id nor `chrome.storage`.
    vi.stubGlobal("chrome", { runtime: {} })
    yield* TestClock.adjust("2 seconds")
    yield* eventually(() => assert.isDefined(reloadButton()))
    assert.lengthOf(hosts(), 0)

    history.replaceState(null, "", "/messages")
    yield* TestClock.adjust("500 millis")
    yield* eventually(() => assert.isUndefined(reloadButton()))
  })
)

it.effect(
  "stays out of the page when the settings can't be read",
  Effect.fnUntraced(function*() {
    const get = vi.fn(() => Promise.reject(new Error("The profile is damaged")))
    vi.stubGlobal("chrome", extension(get))
    yield* Effect.forkScoped(Effect.provide(followSettings, SettingsStore.layer))
    yield* eventually(() => assert.strictEqual(get.mock.calls.length, 1))
    vi.stubGlobal("chrome", { runtime: {} })
    yield* TestClock.adjust("2 seconds")
    assert.lengthOf(hosts(), 0)
    assert.isUndefined(reloadButton())
  })
)
