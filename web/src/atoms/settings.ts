import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import * as Effect from "effect/Effect"
import { liveReactivityKey, settingsReactivityKey, TideApiClient } from "../lib/api/client.ts"

/** The user's time zone, quiet hours and notification settings. */
export const settingsAtom = TideApiClient.query("settings", "get", {
  reactivityKeys: [settingsReactivityKey, liveReactivityKey]
})

/** What a settings change may carry; each part is given whole. */
export type SettingsUpdate = Partial<
  Pick<Settings, "timeZone" | "quietHours" | "notifications" | "captureRetentionDays" | "agent" | "models">
>

/**
 * A fresh atom that changes settings and has every screen read them again; succeeds with the settings as saved. Run
 * each change in its own atom (`useIsolatedWrite`): changes to one shared atom interrupt each other.
 */
export const updateSettingsAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(payload: SettingsUpdate) {
      const client = yield* TideApiClient
      return yield* client.settings.update({ payload })
    }),
    { reactivityKeys: [settingsReactivityKey] }
  )
