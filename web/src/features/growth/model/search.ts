/**
 * The search params of Growth's routes, decoded so a stale or mistyped value falls back instead of failing.
 * @stability unstable
 * @since 0.0.1
 */
import * as Schema from "effect/Schema"

/**
 * Overview's search params: the range in days, 7 unless 30 or 90.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const GrowthSearch = Schema.Struct({
  account: Schema.optionalKey(Schema.String),
  days: Schema.optionalKey(Schema.Literals([7, 30, 90]))
})

/**
 * Overview's decoded search params.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type GrowthSearch = typeof GrowthSearch.Type

/**
 * Posts, What works and Audience: which of the accounts in scope they show, left out for the first. Any text: an id
 * that isn't one of the accounts in scope (stale, or mistyped) shows the first, never an error.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const PostsSearch = Schema.Struct({
  account: Schema.optionalKey(Schema.String)
})

/**
 * The decoded account search param of Posts, What works and Audience.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type PostsSearch = typeof PostsSearch.Type

/**
 * What works' search params: the account (as `PostsSearch`), and 90 for about three months instead of four weeks.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const WhatWorksSearch = Schema.Struct({
  account: Schema.optionalKey(Schema.String),
  days: Schema.optionalKey(Schema.Literal(90))
})

/**
 * What works' decoded search params.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type WhatWorksSearch = typeof WhatWorksSearch.Type

/**
 * Niche's search params: the account (as `PostsSearch`) and over how many days its mix is read (left out for 7). Any
 * number: one the toggle doesn't offer reads as the default week.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const NicheSearch = Schema.Struct({
  account: Schema.optionalKey(Schema.String),
  days: Schema.optionalKey(Schema.Finite)
})

/**
 * Niche's decoded search params.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type NicheSearch = typeof NicheSearch.Type
