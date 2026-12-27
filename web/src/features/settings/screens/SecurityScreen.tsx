/**
 * Settings, Security: a link to manage passkeys and sessions, and the security log.
 * @stability unstable
 * @since 0.0.1
 */
import { buttonVariants } from "@envoyos/tide-ui/button"
import { KeyRoundIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"

import { accountUrl } from "../../../lib/api/origins.ts"
import { SecurityLogCard } from "../components/SecurityLogCard.tsx"

const KEY = <KeyRoundIcon />

/**
 * Shows the link to manage passkeys and sessions in workspace, then the security log.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function SecurityScreen() {
  return (
    <div className="grid gap-5">
      <SettingsSection title="Sign-in">
        <SettingsRow icon={KEY} title="Passkeys and sessions" description="Managed in your EnvoyOS account.">
          <a className={buttonVariants({ variant: "outline", size: "sm" })} href={accountUrl}>Manage</a>
        </SettingsRow>
      </SettingsSection>
      <SecurityLogCard />
    </div>
  )
}
