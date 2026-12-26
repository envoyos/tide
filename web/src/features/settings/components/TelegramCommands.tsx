/**
 * The list of bot commands Tide answers.
 * @stability unstable
 * @since 0.0.1
 */
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"

import { appName } from "../../../lib/session/identity.ts"
import { TELEGRAM_COMMANDS } from "../model/words.ts"

/**
 * Commands routed to Tide by the shared bot.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TelegramCommands() {
  return (
    <SettingsSection
      title="Talking to the bot"
      description={`Use /app tide to address ${appName} through your shared Telegram bot.`}
    >
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2.5 py-4 text-[13px] leading-[18px] max-sm:grid-cols-1 max-sm:gap-y-1">
        {TELEGRAM_COMMANDS.map(({ command, does }) => (
          <div key={command} className="contents">
            <dt className="font-mono font-medium text-fg">{command}</dt>
            <dd className="text-fg-muted max-sm:mb-2">{does}</dd>
          </div>
        ))}
      </dl>
    </SettingsSection>
  )
}
