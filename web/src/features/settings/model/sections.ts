/**
 * Settings' sections, as the section list shows them and the routes are named.
 * @stability unstable
 * @since 0.0.1
 */

/**
 * A section's path.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type SettingsPath =
  | "/settings/accounts"
  | "/settings/memory"
  | "/settings/extension"
  | "/settings/agent"
  | "/settings/ai"
  | "/settings/telegram"
  | "/settings/devices"
  | "/settings/profile"
  | "/settings/security"
  | "/settings/general"
  | "/settings/storage"

/**
 * A section as the list shows it: its path, its label and a one-line description.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SettingsSection {
  readonly to: SettingsPath
  readonly label: string
  readonly description: string
}

/**
 * Every settings section, in the order the list shows them.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SETTINGS_SECTIONS: ReadonlyArray<SettingsSection> = [
  { to: "/settings/accounts", label: "X accounts", description: "Writing briefs, roles and account colors" },
  { to: "/settings/memory", label: "Memory", description: `Saved knowledge and proposals` },
  { to: "/settings/extension", label: "Extension", description: "Setup and capture health" },
  { to: "/settings/agent", label: "Agent", description: "Cycles, their times and connecting T3 Code" },
  { to: "/settings/ai", label: "AI usage", description: "Models, budget and what they cost" },
  { to: "/settings/telegram", label: "Telegram", description: "Reminders, alerts and quiet hours" },
  { to: "/settings/devices", label: "Devices", description: "Pair the extension and manage API tokens" },
  { to: "/settings/profile", label: "Profile", description: "Name, profile photo and workspace account" },
  { to: "/settings/security", label: "Security", description: "Passkeys, active sessions and sign-in history" },
  { to: "/settings/general", label: "Appearance", description: "Theme, accent color and time zone" },
  { to: "/settings/storage", label: "Storage", description: `Saved images` }
]

/**
 * Finds the section `pathname` is in, matching the section's own path or any path under it. Undefined outside every
 * section.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export const sectionAt = (pathname: string): SettingsSection | undefined =>
  SETTINGS_SECTIONS.find((section) => pathname === section.to || pathname.startsWith(`${section.to}/`))
