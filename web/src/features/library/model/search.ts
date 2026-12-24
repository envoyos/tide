/**
 * The library's search as it lives in the URL: the words, and each filter as a value a person can read in a link.
 * @stability unstable
 * @since 0.0.1
 */
import { AccountId } from "@envoyos/tide-domain/Ids"
import { Surface } from "@envoyos/tide-domain/x/Surface"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"

/**
 * How far back posts go: posted in the last day, week, month or quarter.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const Since = Schema.Literals(["day", "week", "month", "quarter"])

/**
 * How far back posts go.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Since = typeof Since.Type

/**
 * Which media a post carries, or `any`.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const Media = Schema.Literals(["any", "photo", "video", "gif"])

/**
 * Which media a post carries.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Media = typeof Media.Type

/**
 * What an account did with a post: read, opened, liked, replied to or bookmarked it.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const Did = Schema.Literals(["read", "opened", "liked", "replied", "bookmarked"])

/**
 * What an account did with a post.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Did = typeof Did.Type

/**
 * The fewest likes a post needs, as the filter offers them.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const MinLikes = Schema.Literals([10, 100, 1000, 10000])

/**
 * The fewest likes a post needs.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type MinLikes = typeof MinLikes.Type

/**
 * The library's search params, each left out when unset.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const LibrarySearch = Schema.Struct({
  q: Schema.optionalKey(Schema.String),
  account: Schema.optionalKey(AccountId),
  author: Schema.optionalKey(Schema.String),
  since: Schema.optionalKey(Since),
  media: Schema.optionalKey(Media),
  likes: Schema.optionalKey(MinLikes),
  did: Schema.optionalKey(Did),
  surface: Schema.optionalKey(Surface)
})

/**
 * The library's decoded search params.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type LibrarySearch = typeof LibrarySearch.Type

/**
 * The Since filter's choices, in the menu's order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SINCE: ReadonlyArray<readonly [Since, string]> = [
  ["day", "Last 24 hours"],
  ["week", "Last 7 days"],
  ["month", "Last 30 days"],
  ["quarter", "Last 3 months"]
]

/**
 * The Media filter's choices, in the menu's order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const MEDIA: ReadonlyArray<readonly [Media, string]> = [
  ["any", "Any media"],
  ["photo", "Photos"],
  ["video", "Videos"],
  ["gif", "GIFs"]
]

/**
 * The Did filter's choices, in the menu's order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const DID: ReadonlyArray<readonly [Did, string]> = [
  ["read", "Read"],
  ["opened", "Opened"],
  ["liked", "Liked"],
  ["replied", "Replied to"],
  ["bookmarked", "Bookmarked"]
]

/**
 * The Likes filter's choices, in the menu's order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const LIKES: ReadonlyArray<readonly [MinLikes, string]> = [
  [10, "10+ likes"],
  [100, "100+ likes"],
  [1000, "1K+ likes"],
  [10000, "10K+ likes"]
]

/**
 * The Surface filter's choices (where on X a post was seen), in the menu's order, with their labels.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SURFACES: ReadonlyArray<readonly [Surface, string]> = [
  ["forYou", "For You"],
  ["following", "Following"],
  ["search", "Search"],
  ["profile", "Profiles"],
  ["post", "Post pages"],
  ["notifications", "Notifications"],
  ["bookmarks", "Bookmarks"],
  ["list", "Lists"]
]

const DAYS: Readonly<Record<Since, number>> = { day: 1, week: 7, month: 30, quarter: 91 }

/**
 * An author as typed, as the API matches it: the handle without its `@`, or nothing for blank.
 * @stability unstable
 * @category converting
 * @since 0.0.1
 */
export const authorOf = (typed: string): string | undefined => {
  const handle = typed.trim().replace(/^@+/, "")

  return handle === "" ? undefined : handle
}

/**
 * The words as the API takes them: trimmed, nothing for blank, at most 200 characters.
 * @stability unstable
 * @category converting
 * @since 0.0.1
 */
export const wordsOf = (typed: string): string | undefined => {
  const words = typed.trim().slice(0, 200)

  return words === "" ? undefined : words
}

/**
 * `search` kept to the accounts the sidebar shows (`scoped`, or every account when undefined): a "Seen by" account it
 * no longer shows drops out.
 * @stability unstable
 * @category filtering
 * @since 0.0.1
 */
export const scopedSearch = (search: LibrarySearch, scoped: ReadonlyArray<AccountId> | undefined): LibrarySearch =>
  scoped === undefined || search.account === undefined || scoped.includes(search.account)
    ? search
    : withSearch(search, { account: undefined })

/**
 * The API's query for a search, `now` dating "past week" and the rest. `scoped` is the accounts the sidebar shows when
 * it shows some, not all: posts any of them saw, narrowed to the "Seen by" account when it is one of them.
 * @stability unstable
 * @category converting
 * @since 0.0.1
 */
export const searchQuery = (search: LibrarySearch, now: number, scoped: ReadonlyArray<AccountId> | undefined) => {
  const { account } = scopedSearch(search, scoped)
  const words = search.q === undefined ? undefined : wordsOf(search.q)
  const author = search.author === undefined ? undefined : authorOf(search.author)

  return {
    ...(words === undefined ? {} : { q: words }),
    ...(account !== undefined ? { account } : scoped === undefined ? {} : { accounts: scoped }),
    ...(author === undefined ? {} : { author }),
    ...(search.since === undefined ? {} : { from: DateTime.makeUnsafe(now - DAYS[search.since] * 86_400_000) }),
    ...(search.media === undefined ? {} : { media: search.media }),
    ...(search.likes === undefined ? {} : { minLikes: search.likes }),
    ...(search.did === undefined ? {} : { did: search.did }),
    ...(search.surface === undefined ? {} : { surface: search.surface })
  }
}

/**
 * `search` with `change` applied, leaving out what is unset or blank.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const withSearch = (
  search: LibrarySearch,
  change: { readonly [K in keyof LibrarySearch]?: LibrarySearch[K] | undefined }
): LibrarySearch => {
  const next: Record<string, unknown> = { ...search, ...change }

  return Object.fromEntries(
    Object.entries(next).filter(([, value]) => value !== undefined && value !== "")
  ) as LibrarySearch
}

/**
 * How many filters are on, words aside: the phone's Filters button shows it.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const filtersOn = (search: LibrarySearch): number =>
  [search.account, search.author, search.since, search.media, search.likes, search.did, search.surface]
    .filter((value) => value !== undefined).length
