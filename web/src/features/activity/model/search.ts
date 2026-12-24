/**
 * The activity screen's state as it lives in the URL: the account, the view, and each view's filters.
 * @stability unstable
 * @since 0.0.1
 */
import { ActivityKind } from "@envoyos/tide-domain/activity/Activity"
import { AccountId } from "@envoyos/tide-domain/Ids"
import * as Schema from "effect/Schema"

/**
 * The screen's views: everything in order, what was read, links opened, videos watched, searches made.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const ActivityView = Schema.Literals(["timeline", "reading", "links", "videos", "searches"])

/**
 * One of the screen's views.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type ActivityView = typeof ActivityView.Type

/**
 * The views in the tabs' order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const VIEWS: ReadonlyArray<readonly [ActivityView, string]> = [
  ["timeline", "Timeline"],
  ["reading", "Reading"],
  ["links", "Links"],
  ["videos", "Videos"],
  ["searches", "Searches"]
]

/**
 * The kinds the timeline filters by, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const KINDS: ReadonlyArray<readonly [ActivityKind, string]> = [
  ["action", "Actions"],
  ["read", "Reads"],
  ["click", "Clicks"],
  ["video", "Videos"],
  ["search", "Searches"]
]

/**
 * How long a post must have held the user for the reading list, in seconds.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const Dwell = Schema.Literals([2, 10, 30])

/**
 * A reading list threshold, in seconds.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Dwell = typeof Dwell.Type

/**
 * The reading list thresholds in the toolbar's order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const DWELLS: ReadonlyArray<readonly [Dwell, string]> = [[2, "2s+"], [10, "10s+"], [30, "30s+"]]

/**
 * The screen's search params, each left out when it is the default.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const ActivitySearch = Schema.Struct({
  account: Schema.optionalKey(AccountId),
  view: Schema.optionalKey(ActivityView),
  kinds: Schema.optionalKey(Schema.Array(ActivityKind)),
  dwell: Schema.optionalKey(Dwell),
  unengaged: Schema.optionalKey(Schema.Boolean)
})

/**
 * The screen's search params, decoded.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type ActivitySearch = typeof ActivitySearch.Type

/**
 * `search` with `change` applied, leaving out what is unset or the default (the timeline, every kind, two seconds, read
 * whether engaged or not). Kinds keep the toolbar's order.
 * @stability unstable
 * @category transforming
 * @since 0.0.1
 */
export const withSearch = (
  search: ActivitySearch,
  change: { readonly [K in keyof ActivitySearch]?: ActivitySearch[K] | undefined }
): ActivitySearch => {
  const next = { ...search, ...change }
  const kinds = next.kinds === undefined ?
    [] :
    KINDS.flatMap(([kind]) => next.kinds?.includes(kind) === true ? [kind] : [])
  return {
    ...(next.account === undefined ? {} : { account: next.account }),
    ...(next.view === undefined || next.view === "timeline" ? {} : { view: next.view }),
    ...(kinds.length === 0 || kinds.length === KINDS.length ? {} : { kinds }),
    ...(next.dwell === undefined || next.dwell === 2 ? {} : { dwell: next.dwell }),
    ...(next.unengaged === true ? { unengaged: true } : {})
  }
}

/**
 * The kinds after one is pressed: on when it was off, off when it was on.
 * @stability unstable
 * @category transforming
 * @since 0.0.1
 */
export const toggledKind = (
  kinds: ReadonlyArray<ActivityKind> | undefined,
  kind: ActivityKind
): ReadonlyArray<ActivityKind> =>
  kinds?.includes(kind) === true ? kinds.filter((each) => each !== kind) : [...(kinds ?? []), kind]
