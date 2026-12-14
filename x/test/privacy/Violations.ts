// Finds values in a fixture that aren't synthetic: an id without the synthetic mark, a word or handle in letters no
// stand-in uses, a link to a real site, an encoded token. It reports where, never the value.
import * as Links from "./Links.ts"
import { isKeptSegment, PHRASES, TEMPLATES } from "./Phrases.ts"
import * as Policy from "./Policy.ts"
import {
  isSyntheticDigits,
  isSyntheticHost,
  isSyntheticId,
  isSyntheticLetters,
  isSyntheticOpaque,
  PLACEHOLDERS,
  SYNTHETIC_FLAG
} from "./Synthetic.ts"

/** A value that isn't synthetic: its path in the fixture and what it is. */
export interface Violation {
  readonly path: string
  readonly kind: string
}

const DAY = 86_400_000

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const tokensAre = (value: string, check: (groups: Record<string, string | undefined>) => boolean) =>
  [...value.matchAll(Policy.textTokens())].every((match) => check(match.groups ?? {}))

const isWord = (word: string) => tokensAre(word, ({ letters }) => letters === undefined || isSyntheticLetters(letters))

const isHandle = (value: string) => {
  const bare = value.replace(/^@/, "")
  return PLACEHOLDERS.handles.has(bare.toLowerCase()) || isWord(bare)
}

const isPlain = (value: string): boolean =>
  tokensAre(value, ({ digits, flag, letters, mention, tag, url }) => {
    if (url !== undefined) return isUrl(url)
    if (mention !== undefined) return isHandle(mention)
    if (tag !== undefined) return isWord(tag.slice(1))
    if (flag !== undefined) return flag === SYNTHETIC_FLAG
    if (digits !== undefined) return !/^[0-9]+$/.test(digits) || isSyntheticDigits(digits)
    return letters === undefined || isSyntheticLetters(letters)
  })

const isName = (value: string) => PLACEHOLDERS.names.has(value) || isPlain(value)

const isText = (value: string): boolean => {
  if (PHRASES.has(value)) return true
  for (const { pattern, slots } of TEMPLATES) {
    const match = pattern.exec(value)
    if (match === null) continue
    return slots.every((slot, index) => {
      const group = match[index + 1]
      return group === undefined || slot === "kept" || (slot === "name" ? isName(group) : isHandle(group))
    })
  }
  if (value.includes(" · ")) return value.split(" · ").every((part) => isKeptSegment(part) || isText(part))
  return isPlain(value)
}

const isCompound = (value: string) =>
  Policy.piecesOf(value).every((piece, index) => {
    if (index % 2 === 1 || piece === "") return true
    if (/^\d+$/.test(piece)) return isSyntheticDigits(piece)
    return Policy.isOpaquePiece(piece) ? isSyntheticOpaque(piece) : isText(piece)
  })

const isSegment = (segment: string) => {
  if (segment === "") return true
  if (/^\d{6,}$/.test(segment)) return isSyntheticDigits(segment)
  return Links.isStructuralSegment(segment) || isCompound(Links.stemOf(segment).stem)
}

const isQuery = (query: string | undefined, kept: (key: string) => boolean) =>
  query === undefined || query.split("&").every((pair) => {
    const [key = "", raw = ""] = pair.split(/=(.*)/s)
    if (Links.KEPT_QUERY.has(key)) return [...raw.matchAll(/\d{7,}/g)].every(([run]) => isSyntheticDigits(run))
    return kept(key) && isValue(decodeURIComponent(raw.replace(/\+/g, " ")), { ...Policy.ROOT, key })
  })

const keptOrText = (key: string) => Links.KEPT_QUERY.has(key) || Links.TEXT_QUERY.has(key)

const isUrl = (value: string): boolean => {
  const { authority, path, query, scheme } = Links.urlPartsOf(value)
  const segments = path.split("/")
  if (authority === undefined || scheme === "twitter") return segments.every(isSegment) && isQuery(query, () => true)
  const host = authority.toLowerCase().replace(/^www\./, "")
  if (host === "t.co") return segments.every((part) => part === "" || isSyntheticOpaque(part)) && query === undefined
  if (Links.X_HOSTS.has(host)) {
    return segments.every((part, index) => {
      if (index === 1 && /^[A-Za-z0-9_]{1,15}$/.test(part) && !Links.X_PAGES.has(part.toLowerCase())) {
        return isHandle(part)
      }
      return index === 2 && segments[1] === "hashtag" ? isWord(part) : isSegment(part)
    }) && isQuery(query, keptOrText)
  }
  if (Links.isXHost(host)) return segments.every(isSegment) && isQuery(query, keptOrText)
  return isSyntheticHost(host) && segments.every((part) => part === "" || isText(part)) && query === undefined
}

const isStructural = (value: string) =>
  [...value.matchAll(Policy.BLOB_RUN)].every(([run]) => !Policy.isBlobRun(run) || isSyntheticOpaque(run)) &&
  [...value.matchAll(/\d{7,}/g)].every(([run]) => isSyntheticDigits(run)) &&
  [...value.matchAll(Policy.MENTION)].every(([mention]) => isHandle(mention)) &&
  (Policy.LABELLED.exec(value)?.[2] === undefined || isText(Policy.LABELLED.exec(value)![2]!))

// Whether the string `value` at `place` is synthetic, or X's structure.
const isValue = (value: string, place: Policy.Place): boolean => {
  const big = Policy.bigNumberOf(value)
  if (big !== undefined) return isSyntheticId(big)
  switch (Policy.kindOf(value, place)) {
    case "verbatim":
      return true
    case "day":
      return /^\d+$/.test(value) ? Number(value) % DAY === 0 : Policy.dayOfXDate(value) === value
    case "structural":
      return isStructural(value)
    case "entry": {
      const { named, pieces } = Policy.entryPartsOf(value)
      return pieces.every((piece) => /^[a-z]+$/.test(piece) || isStructural(piece)) && (named === "" || isName(named))
    }
    case "id":
    case "userId":
      return isSyntheticId(value)
    case "handle":
      return isHandle(value)
    case "tag":
      return isWord(value)
    case "name":
      return isName(value)
    case "display":
      return Links.displayOf(Links.expandedOf(place.parent)!, value) === value
    case "host":
      return Links.isXHost(value.toLowerCase()) || isSyntheticHost(value.toLowerCase().replace(/^www\./, ""))
    case "form":
      return value.split("&").every((pair) => {
        const [key = "", raw = ""] = pair.split(/=(.*)/s)
        return isValue(decodeURIComponent(raw), { ...Policy.ROOT, key })
      })
    case "json":
      return violationsOf(Policy.parseFixture(value)).length === 0
    case "digits":
      return isSyntheticDigits(value)
    case "url":
      return isUrl(value)
    case "node":
      return isSyntheticId(Policy.nodeIdOf(value)!.id)
    case "opaque":
      return isCompound(value)
    case "text":
      return isText(value)
  }
}

const isNumber = (value: number, place: Policy.Place) => {
  const kind = Policy.numberKindOf(value, place)
  if (kind === "day") return value % DAY === 0
  return kind === "number" || isSyntheticId(String(value))
}

/** The values in `fixture` (as `Policy.parseFixture` reads it) that aren't synthetic. */
export const violationsOf = (fixture: unknown): ReadonlyArray<Violation> => {
  const found: Array<Violation> = []
  const visit = (value: unknown, place: Policy.Place, path: string): void => {
    if (Array.isArray(value)) {
      const inner = Policy.itemPlace(place)
      return value.forEach((item, index) => visit(item, inner, `${path}[${index}]`))
    }
    if (typeof value === "string" && !isValue(value, place)) found.push({ path, kind: Policy.kindOf(value, place) })
    if (typeof value === "number" && !isNumber(value, place)) found.push({ path, kind: "number id" })
    if (!isRecord(value)) return
    for (const [key, child] of Object.entries(value)) {
      const at = path === "" ? key : `${path}.${key}`
      if ([...key.matchAll(/\d{7,}/g)].some(([run]) => !isSyntheticDigits(run))) found.push({ path: at, kind: "key" })
      visit(child, Policy.childPlace(value, key, place), at)
    }
  }
  visit(fixture, Policy.ROOT, "")
  return found
}
