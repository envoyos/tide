/**
 * Settings, Security: a link to manage passkeys and sessions, and the security log.
 * @stability unstable
 * @since 0.0.1
 */
import { accountUrl } from "../../../lib/api/origins.ts"
import { SecurityLogCard } from "../components/SecurityLogCard.tsx"

/**
 * Shows the link to manage passkeys and sessions in workspace, then the security log.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function SecurityScreen() {
  return (
    <div className="grid gap-5">
      <a className="text-accent-700 dark:text-accent hover:underline" href={accountUrl}>
        Manage passkeys and sessions in workspace
      </a>
      <SecurityLogCard />
    </div>
  )
}
