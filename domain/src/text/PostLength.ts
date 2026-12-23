/**
 * How long a post is as X counts it, and how long it may be: 280 characters for an account without Premium, 25,000
 * with it. A link counts as 23 characters whatever its length (X wraps every link in t.co), a bare domain too
 * (`entitiesOf` in `./Entities.ts` finds them). Everything else is weighed
 * as X's twitter-text (config v3) weighs it: Latin, Greek, Cyrillic and common punctuation count one, an emoji counts
 * two however many code points it takes, and every other character (CJK among them) counts two.
 *
 * @since 0.0.1
 */
import { entitiesOf } from "./Entities.ts"

/**
 * The longest post an account without Premium can make.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const POST_LIMIT = 280

/**
 * The longest post an account with Premium can make.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const PREMIUM_POST_LIMIT = 25_000

/** What X counts a link as, wrapped in t.co. */
const LINK_LENGTH = 23

/** The code point ranges X counts as one; everything else counts as two (twitter-text config v3). */
const LIGHT: ReadonlyArray<readonly [number, number]> = [[0, 4351], [8192, 8205], [8208, 8223], [8242, 8247]]

const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|\p{Regional_Indicator}|\u20E3/u

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" })

const weightOf = (character: string): number => {
  if (EMOJI.test(character)) return 2
  let weight = 0
  for (const point of character) {
    const code = point.codePointAt(0)!
    weight += LIGHT.some(([start, end]) => code >= start && code <= end) ? 1 : 2
  }
  return weight
}

/**
 * The length of `text` as X counts it.
 *
 * **Example** (A link counts as 23, CJK and emoji as 2)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { postLength } from "@envoyos/tide-domain/text/PostLength"
 *
 * assert.strictEqual(postLength("Read this: https://example.com/a/very/long/path/to/an/article"), 34)
 * assert.strictEqual(postLength("日本語"), 6)
 * assert.strictEqual(postLength("Done 👍🏽"), 7)
 * ```
 *
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const postLength = (text: string): number => {
  const normal = text.normalize("NFC")
  const links = entitiesOf(normal).filter((entity) => entity.kind === "url")
  let length = links.length * LINK_LENGTH
  let cursor = 0
  for (const link of [...links, { start: normal.length, end: normal.length }]) {
    for (const { segment } of graphemes.segment(normal.slice(cursor, link.start))) length += weightOf(segment)
    cursor = link.end
  }
  return length
}

/**
 * The longest post an account can make: {@link PREMIUM_POST_LIMIT} with Premium, {@link POST_LIMIT} otherwise.
 *
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const postLimit = (premium: boolean): number => premium ? PREMIUM_POST_LIMIT : POST_LIMIT
