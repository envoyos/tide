// What each value in a fixture is, by its key, its place and its shape: X's structure (kept), or an id, a handle, a
// name, a link, an opaque token or text (replaced). The anonymizer and the privacy check read values the same way.

import * as Keys from "./Keys.ts"
import * as Links from "./Links.ts"

/**
 * Where a value sits: its key, the object holding it, the key of the list it is in (or the list holding that object),
 * and what that object is.
 */
export interface Place {
  readonly key: string
  readonly parent: Readonly<Record<string, unknown>> | undefined
  readonly list: string | undefined
  readonly parentList: string | undefined
  /** Whether the object holding it is a person's profile (or its `core`, `legacy`). */
  readonly user: boolean
  /** The card value's key (`domain`, `title`), inside a card's `binding_values`. */
  readonly binding: string | undefined
}

/** What a value is, and so how it is replaced. */
export type Kind =
  | "verbatim"
  | "structural"
  | "entry"
  | "id"
  | "userId"
  | "handle"
  | "tag"
  | "name"
  | "display"
  | "host"
  | "form"
  | "json"
  | "day"
  | "digits"
  | "url"
  | "node"
  | "opaque"
  | "text"

const X_DATE = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Z][a-z]{2} \d{2} \d{2}:\d{2}:\d{2} \+0000 \d{4}$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/
const DIGITS = /^\d+$/
const URL_LIKE = /^(?:[a-z][a-z0-9+.-]*:\/\/|\/[^\s/])\S*$/i
const FORM = /^[\w.%-]+=[^&\s]*(?:&[\w.%-]+=[^&\s]*)+$|^[\w.%-]+=[^&\s]+$/

const isJson = (value: string) => {
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

/** Whether `value` is one of X's dates, in its own format or ISO. */
export const isDate = (value: string): boolean => X_DATE.test(value) || ISO_DATE.test(value)

/** X's GraphQL node id, `base64("<Type>:<id>")`: the type and the id, or `undefined`. */
export const nodeIdOf = (value: string): { readonly type: string; readonly id: string } | undefined => {
  if (!/^[A-Za-z0-9+/]{12,}={0,2}$/.test(value) || value.length % 4 !== 0) return undefined
  const match = /^([A-Za-z]+):(\d{1,20})$/.exec(Buffer.from(value, "base64").toString("latin1"))
  return match === null ? undefined : { type: match[1]!, id: match[2]! }
}

/** Whether a token without spaces is opaque (a cursor, a hash, an encoded id) rather than a word. */
export const looksOpaque = (value: string): boolean =>
  value.length >= 8 && !/\s/.test(value) && (/[0-9]/.test(value) && /[A-Za-z]/.test(value) || /[+/=]/.test(value))

/** Whether one piece of a compound token (split at `-`, `:`, `/`) is opaque. */
export const isOpaquePiece = (piece: string): boolean =>
  piece.length >= 4 && !DIGITS.test(piece) && !/^[a-z_]+$/.test(piece) && !/^[A-Z]?[a-z]+$/.test(piece)

/**
 * An entry id's parts: X's words and ids (`trend-<id>-trend-`), then what it names (a trend's name), or `""`.
 */
export const entryPartsOf = (value: string): { readonly pieces: ReadonlyArray<string>; readonly named: string } => {
  const pieces = value.split("-")
  const named = pieces.findIndex((piece) => !/^(?:[a-z]+|\d+|[A-Za-z0-9_+=]{12,})$/.test(piece))
  return named === -1
    ? { pieces, named: "" }
    : { pieces: pieces.slice(0, named), named: pieces.slice(named).join("-") }
}

/** A run that may be an encoded token inside X's structure. */
export const BLOB_RUN = /[A-Za-z0-9_+=]{12,}/g

/** Whether a run is an encoded token (`notification-<token>`, `promoted-tweet-<id>-<hex>`), not one of X's words. */
export const isBlobRun = (run: string): boolean =>
  /\d/.test(run) && /[A-Za-z]/.test(run) &&
  (/^[0-9a-f]+$/.test(run) || ((run.match(/[A-Z]/g)?.length ?? 0) >= 2 && (run.match(/[a-z]/g)?.length ?? 0) >= 2))

/** A mention of a handle. */
export const MENTION = /(?<![A-Za-z0-9_])@[A-Za-z0-9_]{1,15}/g

/** An action with words after its kind (`menu:Not interested in this post`): the kind, then the words. */
export const LABELLED = /^([A-Za-z]+:)(.*\s.*)$/s

/** A compound token's pieces and the separators between them, in order. */
export const piecesOf = (value: string): ReadonlyArray<string> => value.split(/([-:/])/)

/** Whether `value` is a person's profile: X's `User`, or a v1 user with its counts. */
export const isUserObject = (value: Readonly<Record<string, unknown>>): boolean =>
  value.__typename === "User" || ("screen_name" in value && ("followers_count" in value || "friends_count" in value))

/** What the string `value` at `place` is. */
export const kindOf = (value: string, place: Place): Kind => {
  const { binding, key, parent, parentList, user } = place
  if (Keys.DAY_KEYS.has(key) && DIGITS.test(value)) return "day"
  if (user && key === "created_at") return "day"
  if (Keys.isVerbatimKey(key) || isDate(value)) return "verbatim"
  if (binding !== undefined && Keys.BINDING_VERBATIM.test(binding)) return "verbatim"
  if (key === "entryId" || key === "entry_id") return "entry"
  if (Keys.STRUCTURAL_KEYS.has(key)) return "structural"
  if (Keys.ID_KEYS.has(key) && DIGITS.test(value)) {
    const person = (user && (key === "rest_id" || key === "id_str")) ||
      (parentList !== undefined && Keys.MENTIONS.has(parentList))
    return Keys.USER_ID_KEYS.has(key) || person ? "userId" : "id"
  }
  if (Keys.HANDLE_KEYS.has(key)) return "handle"
  if (key === "text" && parentList !== undefined && Keys.TAGS.has(parentList)) return "tag"
  // A card's name is its kind (`summary_large_image`, `poll2choice_text_only`).
  if (key === "name" && parent !== undefined && "binding_values" in parent) return "verbatim"
  if (Keys.NAME_KEYS.has(key)) return "name"
  if ((key === "display_url" || key === "display") && Links.expandedOf(parent) !== undefined) return "display"
  if (binding === "domain" || binding === "vanity_url") return "host"
  if (key === "source" && value.startsWith("<a href=")) return "verbatim"
  if (key === "requestBody" && FORM.test(value)) return "form"
  if (/^[[{]/.test(value) && isJson(value)) return "json"
  if (DIGITS.test(value)) return "digits"
  if (URL_LIKE.test(value)) return "url"
  if (nodeIdOf(value) !== undefined) return "node"
  if (looksOpaque(value)) return "opaque"
  return "text"
}

/** What a number at `place` is: an id (in JSON as a number), a time kept to the day, or a plain number. */
export const numberKindOf = (value: number, place: Place): "userId" | "id" | "day" | "number" => {
  const { key, parent, user } = place
  if (Keys.DAY_KEYS.has(key) || (user && key === "created_at_ms")) return "day"
  if (!Number.isInteger(value) || value < 1000) return "number"
  if (Keys.NUMBER_ID_KEYS.has(key) && (key === "id" ? "id_str" in (parent ?? {}) : `${key}_str` in (parent ?? {}))) {
    return (user && key === "id") || key === "in_reply_to_user_id" ? "userId" : "id"
  }
  return "number"
}

/** `ms` at the start of its UTC day. */
export const dayOf = (ms: number): number => ms - (((ms % 86_400_000) + 86_400_000) % 86_400_000)

/** An X date (`Wed Dec 09 10:00:00 +0000 2026`) at the start of its day. */
export const dayOfXDate = (value: string): string => value.replace(/\d{2}:\d{2}:\d{2}/, "00:00:00")

// Big numbers lose digits in a JSON number; while anonymized they are text with this mark.
const BIG_NUMBER = "\u0000number:"

/** A captured JSON file read with its big numbers (ids) as marked text, so no digit is lost. */
export const parseFixture = (text: string): unknown =>
  JSON.parse(
    text.replace(
      /"(?:[^"\\]|\\.)*"|(?<![\d.eE+-])-?\d{16,}(?![\d.eE])/g,
      (token) => token.startsWith("\"") ? token : `"\\u0000number:${token}"`
    )
  )

/** A fixture as JSON text, its big numbers written as numbers again. */
export const printFixture = (value: unknown): string =>
  JSON.stringify(value, null, 2).replace(/"\\u0000number:(-?\d+)"/g, "$1") + "\n"

/** A value as compact JSON text (a card's JSON inside a string), its big numbers written as numbers again. */
export const printCompact = (value: unknown): string => JSON.stringify(value).replace(/"\\u0000number:(-?\d+)"/g, "$1")

/** The digits of a big number read by `parseFixture`, or `undefined`. */
export const bigNumberOf = (value: string): string | undefined =>
  value.startsWith(BIG_NUMBER) ? value.slice(BIG_NUMBER.length) : undefined

/** `digits` as a big number again. */
export const bigNumber = (digits: string): string => BIG_NUMBER + digits

/** `placeOf` for a key of `parent`, from the place of `parent`. */
export const childPlace = (
  parent: Readonly<Record<string, unknown>>,
  key: string,
  outer: Place | undefined
): Place => {
  const user = isUserObject(parent) || ((outer?.user ?? false) && (outer?.key === "core" || outer?.key === "legacy"))
  const binding = key === "value" && outer?.list === "binding_values" && typeof parent.key === "string"
    ? parent.key
    : outer?.binding
  return { key, parent, list: undefined, parentList: outer?.list, user, binding }
}

/** The place of an item in a list at `place`. */
export const itemPlace = (place: Place): Place => ({ ...place, list: place.key })

/** The place of a fixture's top. */
export const ROOT: Place = {
  key: "",
  parent: undefined,
  list: undefined,
  parentList: undefined,
  user: false,
  binding: undefined
}

/** The tokens of text, each its own kind: links, HTML entities, mentions, tags, flags, digits and letters. */
export const textTokens = (): RegExp =>
  new RegExp(
    [
      "(?<url>(?:https?|twitter):\\/\\/[^\\s\"<>]+)",
      "(?<entity>&(?:amp|lt|gt|quot|apos|#\\d+|#x[0-9a-fA-F]+);)",
      "(?<mention>(?<![\\p{L}\\p{N}_])@[A-Za-z0-9_]{1,15})",
      "(?<tag>(?<![\\p{L}\\p{N}_&])[#＃$][\\p{L}\\p{N}_]*\\p{L}[\\p{L}\\p{N}_]*)",
      "(?<flag>[\\u{1F1E6}-\\u{1F1FF}]{2})",
      "(?<digits>\\p{Nd}+)",
      "(?<letters>[[\\p{L}\\p{M}]--[\\uFE00-\\uFE0F\\u20E3\\u{E0100}-\\u{E01EF}]]+)"
    ].join("|"),
    "gv"
  )
