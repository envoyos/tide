/**
 * Data needed before the first private route. The SDK bounds the encoded summary.
 * @stability unstable
 * @since 0.1.0
 */
import * as Schema from "effect/Schema"

import { Account } from "./accounts/Account.ts"
import { SignedIn } from "./api/AuthApi.ts"
import { AccountId } from "./Ids.ts"
import { Settings } from "./settings/Settings.ts"

/**
 * The active account set is limited by Tide's account quota.
 * @category schemas
 * @stability unstable
 * @since 0.1.0
 */
export const Launch = Schema.toCodecJson(Schema.Struct({
  name: Schema.NonEmptyString,
  icon: Schema.optionalKey(Schema.String),
  current: SignedIn,
  accounts: Schema.optionalKey(Schema.Array(Account)),
  selected: Schema.Array(AccountId),
  settings: Schema.optionalKey(Settings)
}))
