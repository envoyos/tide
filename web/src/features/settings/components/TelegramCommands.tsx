/**
 * The list of bot commands Tide answers.
 * @stability unstable
 * @since 0.0.1
 */
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"

import { TELEGRAM_COMMANDS } from "../model/words.ts"

/**
 * Commands routed to Tide by the shared bot.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TelegramCommands() {
  return (
    <SettingsSection title="Bot commands" description="Send these to your EnvoyOS bot.">
      <Collapsible>
        <CollapsibleTrigger className="py-1 text-sm">Show them</CollapsibleTrigger>
        <CollapsiblePanel>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2.5 pt-2 text-[13px] leading-[18px] max-sm:grid-cols-1 max-sm:gap-y-1">
            {TELEGRAM_COMMANDS.map(({ command, does }) => (
              <div key={command} className="contents">
                <dt className="font-mono font-medium text-fg">{command}</dt>
                <dd className="text-fg-muted max-sm:mb-2">{does}</dd>
              </div>
            ))}
          </dl>
        </CollapsiblePanel>
      </Collapsible>
    </SettingsSection>
  )
}
