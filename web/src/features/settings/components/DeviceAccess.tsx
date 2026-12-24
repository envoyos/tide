/**
 * How device screens tell a missing fresh sign-in apart from other failures, and the link that fixes it.
 * @stability unstable
 * @since 0.0.1
 */
import { Forbidden } from "@envoyos/tide-domain/Errors"
import { Cause } from "effect"

import { accountUrl } from "../../../lib/api/origins.ts"

/**
 * Checks whether a device request failed because the server wants a fresh identity check: a `Forbidden` with reason
 * `freshRequired`.
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export function needsVerification(cause: Cause.Cause<unknown>) {
  const error = Cause.squash(cause)
  return error instanceof Forbidden && error.reason === "freshRequired"
}

/**
 * Shows a link to verify identity in workspace, opened in a new tab, for the toast or form that reports the failure.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function VerifyAccess() {
  return (
    <a href={accountUrl} className="underline" target="_blank" rel="noreferrer">
      Verify your identity in workspace, then try again.
    </a>
  )
}
