import type { Account } from "@envoyos/tide-domain/accounts/Account"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"

/**
 * The account's X id when it is verified, or `null`: only then are posts by that id the user's own.
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const ownId = (account: Account) => account.verifiedAt === null ? null : account.xUserId

/**
 * When a window of the last `days` days starts.
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const windowStart = (days: number) =>
  Effect.map(DateTime.now, (now) => DateTime.subtractDuration(now, Duration.days(days)))
