/**
 * tide's interface inside X: the content script that runs on every public page of X.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"
import { SettingsStore } from "../platform/Settings.ts"
import { followSettings } from "./overlay/FollowSettings.ts"

Effect.runFork(followSettings.pipe(Effect.provide(SettingsStore.layer)))
