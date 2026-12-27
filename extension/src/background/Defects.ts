/**
 * What the background writes to its log, which Chrome shows the person as the extension's errors. A full disk or a Tide
 * that can't be reached is no error of the extension: it is typed, and the popup says it in words. Only a defect, which
 * no one foresaw, is logged.
 * @stability unstable
 * @since 0.0.1
 */
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"

/**
 * Logs `cause` as an error when it holds a defect, and at debug level when everything in it was foreseen.
 * @stability unstable
 * @category logging
 * @since 0.0.1
 */
export const logDefect = (message: string) => (cause: Cause.Cause<unknown>): Effect.Effect<void> =>
  Cause.hasDies(cause) ? Effect.logError(message, cause) : Effect.logDebug(message, cause)
