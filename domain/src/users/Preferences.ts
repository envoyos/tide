/**
 * The owner's display preferences, each key with its own value type: what the web app reads back across devices.
 *
 * @since 0.1.0
 */
import * as Schema from "effect/Schema"
import { AccountId } from "../Ids.ts"
import { Clock } from "../time/Clock.ts"
import { Day } from "../time/LocalClock.ts"

/**
 * The accent colors the web app offers.
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Accent = Schema.Literals(["blue", "yellow", "pink", "purple", "orange", "green"])

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Accent = typeof Accent.Type

// A table's sort and hidden columns; `null` once the owner resets it.
const TableSort = Schema.NullOr(Schema.Array(Schema.Struct({ id: Schema.String, desc: Schema.Boolean })))
const TableHidden = Schema.NullOr(Schema.Array(Schema.String))

const values = {
  theme: Schema.Literals(["light", "dark", "system"]),
  accent: Accent,
  /** The clock every screen, Ask and Telegram write times on; 24-hour until the owner picks. */
  clock: Clock,
  "accounts.selected": Schema.Array(AccountId),
  "suggestions.order": Schema.Literals(["priority", "newest", "oldest"]),
  /** The accounts whose health banner the owner closed, and the day they did: shown again the next day. */
  "health.hidden": Schema.NullOr(Schema.Struct({ day: Day, accounts: Schema.Array(AccountId) })),
  "table.growth.posts.sort": TableSort,
  "table.growth.posts.hidden": TableHidden,
  "table.growth.topPosts.sort": TableSort,
  "table.growth.topPosts.hidden": TableHidden
}

/**
 * Every preference the owner set: a key they never set is missing, and the reader uses its own default.
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Preferences = Schema.Struct({
  theme: Schema.optionalKey(values.theme),
  accent: Schema.optionalKey(values.accent),
  clock: Schema.optionalKey(values.clock),
  "accounts.selected": Schema.optionalKey(values["accounts.selected"]),
  "suggestions.order": Schema.optionalKey(values["suggestions.order"]),
  "health.hidden": Schema.optionalKey(values["health.hidden"]),
  "table.growth.posts.sort": Schema.optionalKey(values["table.growth.posts.sort"]),
  "table.growth.posts.hidden": Schema.optionalKey(values["table.growth.posts.hidden"]),
  "table.growth.topPosts.sort": Schema.optionalKey(values["table.growth.topPosts.sort"]),
  "table.growth.topPosts.hidden": Schema.optionalKey(values["table.growth.topPosts.hidden"])
}).annotate({ identifier: "@envoyos/tide-domain/users/Preferences/Preferences" })

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Preferences = typeof Preferences.Type

const preference = <const Key extends keyof typeof values>(key: Key) =>
  Schema.Struct({ key: Schema.Literal(key), value: values[key] })

/**
 * One preference to store: its key, and a value of that key's type, at most 16 KiB as JSON.
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Preference = Schema.Union([
  preference("theme"),
  preference("accent"),
  preference("clock"),
  preference("accounts.selected"),
  preference("suggestions.order"),
  preference("health.hidden"),
  preference("table.growth.posts.sort"),
  preference("table.growth.posts.hidden"),
  preference("table.growth.topPosts.sort"),
  preference("table.growth.topPosts.hidden")
]).check(Schema.makeFilter((preference) => JSON.stringify(preference.value).length <= 16384)).annotate({
  identifier: "@envoyos/tide-domain/users/Preferences/Preference"
})

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Preference = typeof Preference.Type
