/**
 * The user's settings: the query every screen reads and the atom that changes them.
 * @stability unstable
 * @since 0.0.1
 */
import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey, settingsReactivityKey } from "../lib/api/reactivity.ts"
import { duringRefresh, take } from "../lib/session/launch.ts"

/**
 * The user's time zone, quiet hours and notification settings. The first read takes the value the launch summary
 * carried; later reads ask Tide.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const settingsAtom = TideApiClient.runtime.atom((get) => {
  const initial = take(get.registry, "settings")

  return initial === undefined ? TideApiClient.use((client) => client.settings.get()) : Effect.succeed(initial)
}).pipe(
  TideApiClient.runtime.factory.withReactivity([settingsReactivityKey, liveReactivityKey]),
  Atom.map(duringRefresh)
)

/**
 * What a settings change may carry; each part is given whole.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type SettingsUpdate = Partial<
  Pick<Settings, "timeZone" | "quietHours" | "notifications" | "captureRetentionDays" | "agent" | "models">
>

/**
 * Builds a fresh atom that changes settings and has every screen read them again; it succeeds with the settings as
 * saved. Run each change in its own atom (`useIsolatedWrite`): changes to one shared atom interrupt each other.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const updateSettingsAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(payload: SettingsUpdate) {
      const client = yield* TideApiClient
      return yield* client.settings.update({ payload })
    }),
    { reactivityKeys: [settingsReactivityKey] }
  )
