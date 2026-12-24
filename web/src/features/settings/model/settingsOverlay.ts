/**
 * What the settings screens show while changes are in flight: the server's settings, its latest answer to a change
 * until the settings are read again, and every change still waiting, in the order made.
 * @stability unstable
 * @since 0.0.1
 */
import {
  type AgentSettings,
  type ModelSettings,
  type NotificationSettings,
  type QuietHours,
  Settings
} from "@envoyos/tide-domain/settings/Settings"

/**
 * A change to the settings: any of the time zone, quiet hours, notifications (given whole), capture retention, the
 * agent's settings, the models' switches or their caps (each given whole).
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SettingsChange {
  readonly timeZone?: string
  readonly agent?: AgentSettings
  readonly models?: ModelSettings
  readonly quietHours?: QuietHours | null
  readonly notifications?: NotificationSettings
  readonly captureRetentionDays?: number | null
}

/**
 * The changes in flight and the server's latest answer, with the read of the settings it answered over.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SettingsOverlay {
  readonly pending: ReadonlyArray<{ readonly id: number; readonly change: SettingsChange }>
  readonly answer: { readonly settings: Settings; readonly over: Settings } | null
}

/**
 * The overlay with nothing in flight and no answer, where every screen starts.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const emptyOverlay: SettingsOverlay = { pending: [], answer: null }

/**
 * Adds a change in flight.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const overlayStarted = (overlay: SettingsOverlay, id: number, change: SettingsChange): SettingsOverlay => ({
  ...overlay,
  pending: [...overlay.pending, { id, change }]
})

/**
 * Settles a change: it leaves the pending list, and when the server accepted it, its answer is shown over `saved`
 * until the settings are read again. A refused change simply drops, so what shows falls back to the server's.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const overlaySettled = (
  overlay: SettingsOverlay,
  id: number,
  answer: Settings | null,
  saved: Settings
): SettingsOverlay => ({
  pending: overlay.pending.filter((each) => each.id !== id),
  answer: answer === null ? overlay.answer : { settings: answer, over: saved }
})

/**
 * The settings to show: the latest answer while `saved` is still the read it answered over (a fresh read replaces
 * it), then each change in flight in order.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const shownSettings = (saved: Settings, overlay: SettingsOverlay): Settings => {
  const base = overlay.answer !== null && overlay.answer.over === saved ? overlay.answer.settings : saved
  if (overlay.pending.length === 0) return base

  return new Settings(Object.assign({ ...base }, ...overlay.pending.map((each) => each.change)))
}
