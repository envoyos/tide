/**
 * The settings a screen's skeleton is measured from while the real ones load.
 * @stability unstable
 * @since 0.0.1
 */
import { DEFAULT_NOTIFICATIONS, Settings } from "@envoyos/tide-domain/settings/Settings"

/**
 * Stand-in settings for skeletons: London time, quiet hours from 23:00 to 07:00 and the default notifications. Never
 * saved.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SAMPLE_SETTINGS = new Settings({
  timeZone: "Europe/London",
  quietHours: { from: "23:00", to: "07:00" },
  notifications: DEFAULT_NOTIFICATIONS
})
