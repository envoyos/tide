/**
 * The entities X finds in a post's text: links (bare domains on common TLDs included), mentions, hashtags and
 * cashtags. One owner for these rules, so the length X counts and the text a preview colours agree.
 *
 * @since 0.1.0
 */

/**
 * One entity in a text: its kind, and where it starts and ends (`end` excluded), in UTF-16 code units.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface TextEntity {
  readonly kind: "url" | "mention" | "hashtag" | "cashtag"
  readonly start: number
  readonly end: number
}

// X links bare domains on the common TLDs too; a full list is twitter-text's, this covers what drafts use.
const TLDS = "com|org|net|io|dev|app|ai|co|so|sh|me|xyz|gg|fm|tv|ly|to|page|site|blog|news"
const WORD = "\\p{L}\\p{M}\\p{N}_"
const ENTITY = new RegExp(
  [
    // A domain right after `@` is an email address's, not a link.
    `(?<url>https?:\\/\\/[^\\s]+|(?<![@.\\-${WORD}])(?:[a-z0-9-]+\\.)+(?:${TLDS})(?![\\-${WORD}]|\\.[${WORD}])(?:\\/[^\\s]*)?)`,
    `(?<=^|[^\\w@])(?<mention>@\\w{1,15})(?!\\w)`,
    `(?<=^|[^${WORD}&#])(?<hashtag>#[${WORD}]*[\\p{L}\\p{M}_][${WORD}]*)`,
    `(?<=^|[^\\w$])(?<cashtag>\\$[A-Za-z]{1,6})(?![\\w])`
  ].join("|"),
  "giu"
)

// Punctuation that ends a sentence after a link is not part of it.
const TRAILING = new Set([".", ",", "!", "?", ":", ";", "'", "\"", ")", "]"])

const count = (text: string, character: string) => text.split(character).length - 1

/** A link without the punctuation after it; a closing bracket it opened itself stays (`/wiki/Foo_(bar)`). */
const linkEnd = (text: string, start: number, end: number): number => {
  while (end > start && TRAILING.has(text[end - 1]!)) {
    const last = text[end - 1]!
    const opener = last === ")" ? "(" : last === "]" ? "[" : undefined
    const link = text.slice(start, end)
    if (opener !== undefined && count(link, opener) >= count(link, last)) break
    end -= 1
  }
  return end
}

/**
 * The entities in `text`, in order. A link's closing punctuation is not part of it.
 *
 * **Example** (A bare domain and a hashtag)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { entitiesOf } from "@envoyos/tide-domain/text/Entities"
 *
 * assert.deepStrictEqual(entitiesOf("see tide.dev #café"), [
 *   { kind: "url", start: 4, end: 12 },
 *   { kind: "hashtag", start: 13, end: 18 }
 * ])
 * ```
 *
 * @stability unstable
 * @category getters
 * @since 0.1.0
 */
export const entitiesOf = (text: string): ReadonlyArray<TextEntity> =>
  Array.from(text.matchAll(ENTITY), (match): TextEntity => {
    const groups = match.groups ?? {}
    const start = match.index
    const end = start + match[0].length
    if (groups.url !== undefined) return { kind: "url", start, end: linkEnd(text, start, end) }
    const kind = groups.mention !== undefined ? "mention" : groups.hashtag !== undefined ? "hashtag" : "cashtag"
    return { kind, start, end }
  })
