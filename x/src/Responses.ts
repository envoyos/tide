/**
 * A whole response of X's web API read at once: every post and person in it, wherever X nested them, and the entries
 * of its feed in the order X served them. A post or person that no longer fits tide's schemas is a failure with its
 * path; the rest of the response is still read.
 *
 * @since 0.0.1
 */
import { XPostId } from "@envoyos/tide-domain/Ids"
import { mergeSightings } from "@envoyos/tide-domain/posts/Sightings"
import type { Surface } from "@envoyos/tide-domain/x/Surface"
import * as Predicate from "effect/Predicate"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import { surfaceOf } from "./Operations.ts"
import { holdsPost, type ParsedPost, parsePost } from "./Posts.ts"
import { RawTweet, RawUser } from "./Raw.ts"
import { type ParsedUser, parseUser } from "./Users.ts"

/**
 * A post as a feed served it: its place (1 for the first post in the response), whether it was an ad, and the line X
 * showed above it ("Liked by …", "… follows"), if any.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface FeedEntry {
  readonly postId: XPostId
  readonly position: number
  readonly promoted: boolean
  readonly socialContext: string | null
}

/**
 * Something in a response that no longer fits: where it is (`data.home.….tweet_results.result`) and why.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ParseFailure {
  readonly path: string
  readonly message: string
}

/**
 * What a response held.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ParsedResponse {
  readonly surface: Surface
  readonly posts: ReadonlyArray<ParsedPost>
  readonly users: ReadonlyArray<ParsedUser>
  readonly entries: ReadonlyArray<FeedEntry>
  readonly failures: ReadonlyArray<ParseFailure>
  /** Whether it held a timeline's instructions, even an empty one's. */
  readonly timeline: boolean
}

const isPostId = Schema.is(XPostId)
const decodeTweet = Schema.decodeUnknownResult(RawTweet)
const decodeUser = Schema.decodeUnknownResult(RawUser)

// One item read on its own: whatever it throws is its failure, so its neighbors still read.
const readItem = <A>(read: () => Result.Result<A, string>): Result.Result<A, string> => {
  const thrown = Result.try(read)
  return Result.isSuccess(thrown) ? thrown.success : Result.fail(`reading it threw: ${String(thrown.failure)}`)
}

// The same post twice in one response (TweetDetail's focal post in the thread, and a slim copy of it beside): one
// copy, the fuller one's fields kept, a count known by either copy known.
const mergeCopies = (older: ParsedPost, newer: ParsedPost): ParsedPost => {
  const unknownCounts = (newer.unknownCounts ?? []).filter((key) => older.unknownCounts?.includes(key) ?? false)
  return {
    post: mergeSightings(older.post, newer.post, newer.unknownCounts),
    state: newer.state ?? older.state,
    ...(unknownCounts.length === 0 ? {} : { unknownCounts })
  }
}

const typename = (value: unknown) =>
  Predicate.hasProperty(value, "__typename") && Predicate.isString(value.__typename) ? value.__typename : undefined

// The post a timeline item holds, behind X's visibility wrapper or not.
const itemPostId = (itemContent: unknown): string | undefined => {
  if (!Predicate.hasProperty(itemContent, "tweet_results")) return undefined
  const results = itemContent.tweet_results
  const result = Predicate.hasProperty(results, "result") ? results.result : undefined
  const post = Predicate.hasProperty(result, "tweet") ? result.tweet : result
  return Predicate.hasProperty(post, "rest_id") && Predicate.isString(post.rest_id) ? post.rest_id : undefined
}

const textAt = (value: unknown, ...path: ReadonlyArray<string>): string | null => {
  let current = value
  for (const key of path) current = Predicate.hasProperty(current, key) ? current[key] : undefined
  return Predicate.isString(current) ? current : null
}

// An item's content: `itemContent` in X's older shape, `content` in its current one.
const itemContentOf = (item: unknown): unknown =>
  Predicate.hasProperty(item, "itemContent")
    ? item.itemContent
    : Predicate.hasProperty(item, "content")
    ? item.content
    : undefined

// The items of an entry, in order: one for a single item, each item of a module (a conversation, a thread).
const itemsOf = (entry: unknown): ReadonlyArray<unknown> => {
  const content = Predicate.hasProperty(entry, "content") ? entry.content : undefined
  if (Predicate.hasProperty(content, "items") && Array.isArray(content.items)) {
    return content.items.map((item) => Predicate.hasProperty(item, "item") ? itemContentOf(item.item) : undefined)
  }
  const single = itemContentOf(content)
  return single === undefined ? [] : [single]
}

// The entries of a timeline's instructions (typed by `type` in X's older shape, `__typename` in its current one):
// added, pinned and replaced entries, in the order X sent them.
const entriesOf = (instructions: ReadonlyArray<unknown>): ReadonlyArray<unknown> =>
  instructions.flatMap((instruction) => {
    if (!Predicate.hasProperty(instruction, "type") && !Predicate.hasProperty(instruction, "__typename")) return []
    if (Predicate.hasProperty(instruction, "entries") && Array.isArray(instruction.entries)) return instruction.entries
    if (Predicate.hasProperty(instruction, "entry")) return [instruction.entry]
    return []
  })

// Where the walk is: the key (or index) it took from its parent.
interface Step {
  readonly parent: Step | null
  readonly key: string | number
}

// `data.home.…[0].tweet_results.result`, from the walk's chain of keys.
const pathOf = (at: Step | null): string => {
  const keys: Array<string | number> = []
  for (let step = at; step !== null; step = step.parent) keys.push(step.key)
  return keys.reverse().reduce<string>(
    (path, key) => typeof key === "number" ? `${path}[${key}]` : path === "" ? key : `${path}.${key}`,
    ""
  )
}

/**
 * Reads a response of `operation` with JSON body `body`.
 *
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const parseResponse = (operation: string, body: unknown): ParsedResponse => {
  const posts = new Map<string, ParsedPost>()
  const users = new Map<string, ParsedUser>()
  const failures: Array<ParseFailure> = []
  const entries: Array<FeedEntry> = []
  const placed = new Set<string>()
  let timeline = false

  const readTimeline = (instructions: ReadonlyArray<unknown>) => {
    timeline = true
    for (const entry of entriesOf(instructions)) {
      const entryId = textAt(entry, "entryId") ?? textAt(entry, "entry_id") ?? ""
      const header = textAt(entry, "content", "header", "socialContext", "text") ??
        textAt(entry, "content", "header", "social_context", "text")
      for (const itemContent of itemsOf(entry)) {
        const postId = itemPostId(itemContent)
        if (!isPostId(postId) || placed.has(postId)) continue
        placed.add(postId)
        entries.push({
          postId,
          position: entries.length + 1,
          promoted: Predicate.hasProperty(itemContent, "promotedMetadata") || entryId.startsWith("promoted"),
          socialContext: textAt(itemContent, "socialContext", "text") ??
            textAt(itemContent, "social_context", "text") ?? header
        })
      }
    }
  }

  // The walk keeps where it is as a chain of keys and spells the path out only for a failure: most responses have none,
  // and a timeline has thousands of nodes.
  const walk = (value: unknown, at: Step | null): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, { parent: at, key: index }))
      return
    }
    if (!Predicate.isObject(value)) return

    const kind = typename(value)
    if (kind === "Tweet" && holdsPost(value)) {
      const parsed = readItem(() =>
        Result.flatMap(Result.mapError(decodeTweet(value), (issue) => issue.message), parsePost)
      )
      if (Result.isSuccess(parsed)) {
        const seen = posts.get(parsed.success.post.id)
        posts.set(parsed.success.post.id, seen === undefined ? parsed.success : mergeCopies(seen, parsed.success))
      } else failures.push({ path: pathOf(at), message: parsed.failure })
    }
    // A person's profile; X also types a profile's timeline container `User`, without an id, which isn't one.
    if (kind === "User" && Predicate.hasProperty(value, "rest_id")) {
      const parsed = readItem(() =>
        Result.flatMap(Result.mapError(decodeUser(value), (issue) => issue.message), parseUser)
      )
      if (Result.isFailure(parsed)) failures.push({ path: pathOf(at), message: parsed.failure })
      else if (parsed.success !== undefined) users.set(parsed.success.user.id, parsed.success)
    }
    if (Predicate.hasProperty(value, "instructions") && Array.isArray(value.instructions)) {
      readTimeline(value.instructions)
    }
    for (const [key, child] of Object.entries(value)) walk(child, { parent: at, key })
  }

  walk(body, null)
  return {
    surface: surfaceOf(operation),
    posts: [...posts.values()],
    users: [...users.values()],
    entries,
    failures,
    timeline
  }
}
