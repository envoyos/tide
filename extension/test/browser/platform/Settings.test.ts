import { assert, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { DEFAULT_SETTINGS, eraseOldTokens, SettingsStore } from "../../../src/platform/Settings.ts"
import { stubChrome } from "../../utils/Chrome.ts"

it.effect("two changes at the same time: both are kept", () =>
  Effect.gen(function*() {
    yield* stubChrome()
    const settings = yield* SettingsStore

    yield* Effect.all([
      settings.update({ paused: true }),
      settings.update({ overlay: { dots: false } }),
      settings.update({ overlay: { ask: false } })
    ], { concurrency: "unbounded" })

    assert.deepStrictEqual(yield* settings.read, {
      ...DEFAULT_SETTINGS,
      paused: true,
      overlay: { ...DEFAULT_SETTINGS.overlay, dots: false, ask: false }
    })
  }).pipe(Effect.provide(SettingsStore.layer)))

it.effect("settings that can't be read: capture is held back", () =>
  Effect.gen(function*() {
    yield* stubChrome({ settings: { paused: "yes" } })

    assert.isTrue((yield* (yield* SettingsStore).read).paused)
  }).pipe(Effect.provide(SettingsStore.layer)))

it.effect("a device token an older build left where X's pages can read it: gone, and the other settings stay", () =>
  Effect.gen(function*() {
    const token = "tide_extension_test"
    const stored = yield* stubChrome({
      settings: { serverUrl: "https://tide.example.test", token, captureInterface: false },
      uploader: { connections: { a: { token } }, current: "a" }
    })

    yield* eraseOldTokens

    assert.notInclude(JSON.stringify(stored), token)
    assert.deepStrictEqual(stored["settings"], {
      ...DEFAULT_SETTINGS,
      serverUrl: "https://tide.example.test",
      captureInterface: false
    })
  }).pipe(Effect.provide(SettingsStore.layer)))
