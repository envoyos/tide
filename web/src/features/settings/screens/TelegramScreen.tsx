/**
 * Settings, Telegram: the linked chat, the alert rules and the bot commands.
 * @stability unstable
 * @since 0.0.1
 */
import type { Settings } from "@envoyos/tide-domain/settings/Settings"

import { settingsAtom } from "../../../atoms/settings.ts"
import { Loaded } from "../components/Loaded.tsx"
import { TelegramCommands } from "../components/TelegramCommands.tsx"
import { TelegramLinkCard } from "../components/TelegramLinkCard.tsx"
import { TelegramAlerts, TelegramTiming } from "../components/TelegramRules.tsx"
import { useSettingsChange } from "../hooks/useSettingsChange.ts"
import { SAMPLE_SETTINGS } from "../model/sampleSettings.ts"

/**
 * Telegram: the linked chat, when it may message, which alerts it sends and what to send it.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function TelegramScreen() {
  return (
    <>
      <TelegramLinkCard />
      <Loaded atom={settingsAtom} sample={SAMPLE_SETTINGS} what="your alert settings">{renderRules}</Loaded>
      <TelegramCommands />
    </>
  )
}

function renderRules(saved: Settings) {
  return <Rules saved={saved} />
}

function Rules({ saved }: { readonly saved: Settings }) {
  const { settings, change } = useSettingsChange(saved)

  return (
    // One box for the skeleton to measure, with the rule the frame draws between its sections.
    <div className="grid gap-5 border-t border-border pt-5">
      <TelegramTiming settings={settings} onChange={change} />
      <TelegramAlerts settings={settings} onChange={change} />
    </div>
  )
}
