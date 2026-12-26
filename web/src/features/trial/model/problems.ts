/**
 * Why a trial draft wasn't saved, in words that say what to do about it.
 * @stability unstable
 * @since 0.1.0
 */
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { TrialChanged, TrialFull } from "@envoyos/tide-domain/trial/TrialApi"
import { isHttpClientError } from "effect/http/HttpClientError"

/**
 * Words a save that failed while the trial goes on. The editor keeps the text either way.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const saveProblem = (error: unknown): string => {
  if (error instanceof TrialChanged) {
    return "Another tab changed these drafts. Copy your text and reload to see the latest version."
  }
  if (error instanceof TrialFull) return "You can keep up to 80 drafts. Delete one before adding another."
  if (error instanceof Unavailable) return "Tide couldn’t save this now. Your text is still here, so try again shortly."
  if (isHttpClientError(error) && error.response?.status === 400) {
    return "Couldn’t save this draft. Check the text and time, then try again."
  }

  return "Couldn’t confirm the save. Reload to check your drafts."
}
