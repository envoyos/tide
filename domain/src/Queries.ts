/**
 * Query parameters the read endpoints share: which account, from when, over how many days.
 *
 * @since 0.0.1
 */
import * as Schema from "effect/Schema"
import { AccountId } from "./Ids.ts"

/**
 * The account a read is about.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const AccountQuery = { account: AccountId }

/**
 * Only what happened from `since` (an ISO date-time) on; everything when left out.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const SinceQuery = { since: Schema.optionalKey(Schema.DateTimeUtcFromString) }

/**
 * A window of `days` days back from now, 1 to 3650 (ten years: all of it); each endpoint says its default.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const WindowQuery = {
  days: Schema.optionalKey(
    Schema.NumberFromString.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 3650 }))
  )
}

/**
 * A list filter in a query: the key repeated once per value (`status=kept&status=posted`), each value decoded by
 * `item`, 1 to `max` of them. A value `item` refuses fails the request with a 400; it is never dropped.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const QueryList = <S extends Schema.Top>(item: S, max: number) =>
  Schema.optionalKey(Schema.Array(item).check(Schema.isMinLength(1), Schema.isMaxLength(max)))
