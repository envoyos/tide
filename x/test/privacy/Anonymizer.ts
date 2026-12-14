// Replaces every personal value in captured X responses with a synthetic one, consistently across a set of fixtures:
// the same id, handle, name, text, link or token becomes the same stand-in wherever it appears. X's structure, dates
// and counts stay, so the parser reads a fixture as it read the capture.
import * as Links from "./Links.ts"
import { isKeptSegment, PHRASES, TEMPLATES } from "./Phrases.ts"
import * as Policy from "./Policy.ts"
import {
  isSyntheticId,
  LEGACY_START,
  PLACEHOLDERS,
  type Random,
  randomFor,
  snowflakeMillis,
  SYNTHETIC_FLAG,
  syntheticDigits,
  syntheticHost,
  syntheticIdAt,
  syntheticLetters,
  syntheticOpaque
} from "./Synthetic.ts"

/** Values other fixtures already use, which new stand-ins must not take. */
export interface Taken {
  readonly ids: ReadonlySet<string>
  readonly handles: ReadonlySet<string>
}

interface Ids {
  readonly has: (id: string) => boolean
  readonly id: (id: string, user: boolean) => string
  readonly alias?: (id: string, placeholder: string) => void
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

// Upper case where `original` has it, code point by code point.
const withCaseOf = (synthetic: string, original: string): string => {
  const cases = [...original]
  return [...synthetic].map((char, index) => /\p{Lu}/u.test(cases[index] ?? "") ? char.toUpperCase() : char).join("")
}

const compareIds = (left: string, right: string) => BigInt(left) < BigInt(right) ? -1 : 1

// Each id gets a synthetic one at the same time: a post's to the second (its date stays readable from its id), a
// person's to the day. Ids in one second (or day) keep their order.
const allocateIds = (
  seen: ReadonlyMap<string, boolean>,
  aliases: ReadonlyMap<string, string>,
  taken: ReadonlySet<string>
): Map<string, string> => {
  const map = new Map(aliases)
  const used = new Set(taken)
  const buckets = new Map<number, Array<string>>()
  for (const [id, user] of seen) {
    if (map.has(id) || isSyntheticId(id)) continue
    const ms = snowflakeMillis(id)
    const start = ms === undefined ? LEGACY_START + 1 : user ? Policy.dayOf(ms) : ms - (ms % 1000)
    buckets.set(start, [...(buckets.get(start) ?? []), id])
  }
  for (const [start, ids] of [...buckets].sort(([left], [right]) => left - right)) {
    let at = start
    for (const id of ids.sort(compareIds)) {
      while (used.has(syntheticIdAt(at))) at++
      const synthetic = syntheticIdAt(at)
      used.add(synthetic)
      map.set(id, synthetic)
    }
  }
  return map
}

const makeWalker = (ids: Ids, taken: Taken) => {
  const memos = new Map<string, Map<string, string>>()
  const usedHandles = new Set(taken.handles)
  const usedHosts = new Set<string>()

  // The same value always gets the same stand-in; a new one is drawn from a seed that counts, never from the value.
  const memo = (kind: string, key: string, make: (random: Random) => string): string => {
    const map = memos.get(kind) ?? new Map<string, string>()
    memos.set(kind, map)
    const found = map.get(key)
    if (found !== undefined) return found
    const made = make(randomFor(`${kind}:${map.size}`))
    map.set(key, made)
    return made
  }

  const unique = (used: Set<string>, draw: () => string, refused: (value: string) => boolean = () => false) => {
    let value = draw()
    while (used.has(value.toLowerCase()) || refused(value)) value = draw()
    used.add(value.toLowerCase())
    return value
  }

  const digits = (run: string): string => {
    if (ids.has(run) || snowflakeMillis(run) !== undefined) return ids.id(run, false)
    if (run.length < 7) return run
    return memo("digits", run, (random) => syntheticDigits(run.length, random))
  }

  const opaque = (token: string) => memo("opaque", token, (random) => syntheticOpaque(token, random))

  const compound = (value: string): string =>
    Policy.piecesOf(value).map((piece, index) => {
      if (index % 2 === 1 || piece === "") return piece
      if (/^\d+$/.test(piece)) return digits(piece)
      return Policy.isOpaquePiece(piece) ? opaque(piece) : text(piece)
    }).join("")

  // Letters and digits of a handle or tag replaced, `_` kept.
  const wordLike = (word: string, random: Random) =>
    word.replace(Policy.textTokens(), (...match) => {
      const groups = match.at(-1) as Record<string, string | undefined>
      if (groups.letters !== undefined) return syntheticLetters(groups.letters, random)
      if (groups.digits !== undefined) return [...groups.digits].map(() => String(random(10))).join("")
      return match[0] as string
    })

  const handle = (value: string): string => {
    const at = value.startsWith("@") ? "@" : ""
    const bare = value.slice(at.length)
    if (PLACEHOLDERS.handles.has(bare.toLowerCase())) return value
    const synthetic = memo("handle", bare.toLowerCase(), (random) =>
      unique(
        usedHandles,
        () => wordLike(bare.toLowerCase(), random),
        (drawn) => Links.X_PAGES.has(drawn)
      ))
    return at + withCaseOf(synthetic, bare)
  }

  const tag = (body: string) =>
    withCaseOf(memo("tag", body.toLowerCase(), (random) => wordLike(body.toLowerCase(), random)), body)

  const host = (value: string): string => {
    const name = value.toLowerCase().replace(/^www\./, "")
    if (Links.isXHost(name) || PLACEHOLDERS.hosts.has(name)) return value
    return memo("host", name, (random) => unique(usedHosts, () => syntheticHost(random)))
  }

  const scramble = (value: string, random: Random): string =>
    value.replace(Policy.textTokens(), (...match) => {
      const groups = match.at(-1) as Record<string, string | undefined>
      if (groups.url !== undefined) return url(groups.url)
      if (groups.mention !== undefined) return handle(groups.mention)
      if (groups.tag !== undefined) return groups.tag.slice(0, 1) + tag(groups.tag.slice(1))
      if (groups.flag !== undefined) return SYNTHETIC_FLAG
      if (groups.digits !== undefined) {
        return /^[0-9]+$/.test(groups.digits)
          ? digits(groups.digits)
          : syntheticDigits(groups.digits.length + 1, random).slice(1)
      }
      if (groups.letters !== undefined) return syntheticLetters(groups.letters, random)
      return match[0] as string
    })

  const name = (value: string): string =>
    PLACEHOLDERS.names.has(value) ? value : memo("name", value, (random) => scramble(value, random))

  const templated = (value: string): string | undefined => {
    for (const { pattern, slots } of TEMPLATES) {
      const match = pattern.exec(value)
      if (match?.indices === undefined) continue
      let out = value
      for (let group = slots.length; group >= 1; group--) {
        const span = match.indices[group]
        const slot = slots[group - 1]
        if (span === undefined || slot === "kept") continue
        const original = value.slice(span[0], span[1])
        out = out.slice(0, span[0]) + (slot === "name" ? name(original) : handle(original)) + out.slice(span[1])
      }
      return out
    }
    return undefined
  }

  const text = (value: string): string =>
    memo("text", value, (random) => {
      if (PHRASES.has(value)) return value
      const fromTemplate = templated(value)
      if (fromTemplate !== undefined) return fromTemplate
      if (value.includes(" · ")) {
        return value.split(" · ").map((part) => isKeptSegment(part) ? part : text(part)).join(" · ")
      }
      return scramble(value, random)
    })

  const segment = (value: string): string => {
    if (value === "") return value
    if (/^\d{6,}$/.test(value)) return digits(value)
    if (Links.isStructuralSegment(value)) return value
    const { stem, tail } = Links.stemOf(value)
    return compound(stem) + tail
  }

  const query = (value: string | undefined, keep: (key: string) => boolean): string => {
    if (value === undefined) return ""
    const pairs = value.split("&").flatMap((pair) => {
      const [key = "", raw = ""] = pair.split(/=(.*)/s)
      if (!keep(key)) return []
      if (Links.KEPT_QUERY.has(key)) return [`${key}=${raw.replace(/\d{7,}/g, digits)}`]
      const decoded = decodeURIComponent(raw.replace(/\+/g, " "))
      return [`${key}=${encodeURIComponent(string(decoded, { ...Policy.ROOT, key }))}`]
    })
    return pairs.length === 0 ? "" : `?${pairs.join("&")}`
  }

  const xPath = (path: string) => {
    const parts = path.split("/")
    return parts.map((part, index) => {
      if (index === 1 && /^[A-Za-z0-9_]{1,15}$/.test(part) && !Links.X_PAGES.has(part.toLowerCase())) {
        return handle(part)
      }
      if (index === 2 && parts[1] === "hashtag") return tag(part)
      return segment(part)
    }).join("/")
  }

  const keptOrText = (key: string) => Links.KEPT_QUERY.has(key) || Links.TEXT_QUERY.has(key)

  const url = (value: string): string =>
    memo("url", value, () => {
      const { authority, path, query: search, scheme } = Links.urlPartsOf(value)
      if (authority === undefined) return path.split("/").map(segment).join("/") + query(search, () => true)
      const hostName = authority.toLowerCase().replace(/^www\./, "")
      const prefix = `${scheme === undefined ? "" : `${scheme}:`}//`
      if (scheme === "twitter") {
        return prefix + authority + path.split("/").map(segment).join("/") + query(search, () => true)
      }
      if (hostName === "t.co") {
        return prefix + authority + path.split("/").map((part) => part === "" ? part : opaque(part)).join("/")
      }
      if (Links.X_HOSTS.has(hostName)) return prefix + authority + xPath(path) + query(search, keptOrText)
      if (Links.isXHost(hostName)) {
        return prefix + authority + path.split("/").map(segment).join("/") + query(search, keptOrText)
      }
      return `${prefix}${host(hostName)}${path.split("/").map((part) => part === "" ? part : text(part)).join("/")}`
    })

  // X's structure with ids and tokens in it: tokens first, so a token reads the same here as in a link.
  const structural = (value: string): string =>
    value
      .replace(Policy.BLOB_RUN, (run) => Policy.isBlobRun(run) ? opaque(run) : run)
      .replace(/\d{7,}/g, digits)
      .replace(Policy.MENTION, handle)
      .replace(Policy.LABELLED, (_, prefix: string, rest: string) => prefix + text(rest))

  const string = (value: string, place: Policy.Place): string => {
    const big = Policy.bigNumberOf(value)
    if (big !== undefined) return Policy.bigNumber(ids.id(big, place.user && place.key === "id"))
    switch (Policy.kindOf(value, place)) {
      case "verbatim":
        return value
      case "day":
        return /^\d+$/.test(value) ? String(Policy.dayOf(Number(value))) : Policy.dayOfXDate(value)
      case "structural":
        return structural(value)
      case "entry": {
        const { named, pieces } = Policy.entryPartsOf(value)
        const kept = pieces.map((piece) => /^[a-z]+$/.test(piece) ? piece : structural(piece))
        return named === "" ? kept.join("-") : [...kept, name(named)].join("-")
      }
      case "id":
        return ids.id(value, false)
      case "userId":
        return ids.id(value, true)
      case "handle":
        return handle(value)
      case "tag":
        return tag(value)
      case "name":
        return name(value)
      case "display":
        return Links.displayOf(url(Links.expandedOf(place.parent)!), value)
      case "host":
        return host(value)
      case "form":
        return value.split("&").map((pair) => {
          const [key = "", raw = ""] = pair.split(/=(.*)/s)
          return `${key}=${encodeURIComponent(string(decodeURIComponent(raw), { ...Policy.ROOT, key }))}`
        }).join("&")
      case "json":
        return Policy.printCompact(walk(Policy.parseFixture(value), Policy.ROOT))
      case "digits":
        return digits(value)
      case "url":
        return url(value)
      case "node": {
        const node = Policy.nodeIdOf(value)!
        return Buffer.from(`${node.type}:${ids.id(node.id, node.type.startsWith("User"))}`, "latin1").toString("base64")
      }
      case "opaque":
        return compound(value)
      case "text":
        return text(value)
    }
  }

  const number = (value: number, place: Policy.Place): unknown => {
    const kind = Policy.numberKindOf(value, place)
    if (kind === "day") return Policy.dayOf(value)
    if (kind === "number") return value
    const synthetic = ids.id(String(value), kind === "userId")
    return Number.isSafeInteger(Number(synthetic)) ? Number(synthetic) : Policy.bigNumber(synthetic)
  }

  // X's relay id for a person's results keeps the real id where the first anonymization put a placeholder beside it.
  const noteAlias = (value: Readonly<Record<string, unknown>>) => {
    if (ids.alias === undefined || typeof value.id !== "string" || !isRecord(value.result)) return
    const node = Policy.nodeIdOf(value.id)
    const rest = value.result.rest_id
    if (node?.type === "UserResults" && typeof rest === "string" && PLACEHOLDERS.ids.has(rest) && node.id !== rest) {
      ids.alias(node.id, rest)
    }
  }

  const walk = (value: unknown, place: Policy.Place): unknown => {
    if (Array.isArray(value)) {
      const inner = Policy.itemPlace(place)
      return value.map((item) => walk(item, inner))
    }
    if (typeof value === "string") return string(value, place)
    if (typeof value === "number") return number(value, place)
    if (!isRecord(value)) return value
    noteAlias(value)
    // Some keys are ids: a card's media by `3_<id>`.
    return Object.fromEntries(
      Object.entries(value).map((
        [key, child]
      ) => [key.replace(/\d{7,}/g, digits), walk(child, Policy.childPlace(value, key, place))])
    )
  }

  return (fixture: unknown) => walk(fixture, Policy.ROOT)
}

/** The ids and handles `fixtures` (already anonymized) use, for `anonymize` to leave to them. */
export const takenBy = (fixtures: ReadonlyArray<unknown>): Taken => {
  const ids = new Set<string>()
  const handles = new Set<string>()
  const visit = (value: unknown, place: Policy.Place): void => {
    if (Array.isArray(value)) return value.forEach((item) => visit(item, Policy.itemPlace(place)))
    if (typeof value === "string") {
      const kind = Policy.kindOf(value, place)
      if (kind === "id" || kind === "userId") ids.add(value)
      if (kind === "handle") handles.add(value.replace(/^@/, "").toLowerCase())
      return
    }
    if (!isRecord(value)) return
    for (const [key, child] of Object.entries(value)) visit(child, Policy.childPlace(value, key, place))
  }
  fixtures.forEach((fixture) => visit(fixture, Policy.ROOT))
  return { ids, handles }
}

/**
 * `fixtures` (as `Policy.parseFixture` reads them) with every personal value replaced, one stand-in per value across
 * all of them. The same fixtures always give the same result. `taken` holds what fixtures kept beside these use.
 */
export const anonymize = (
  fixtures: ReadonlyArray<unknown>,
  taken: Taken = { ids: new Set(), handles: new Set() }
): ReadonlyArray<unknown> => {
  const seen = new Map<string, boolean>()
  const aliases = new Map<string, string>()
  const collect = makeWalker({
    has: (id) => seen.has(id),
    id: (id, user) => {
      seen.set(id, (seen.get(id) ?? false) || user)
      return id
    },
    alias: (id, placeholder) => aliases.set(id, placeholder)
  }, taken)
  fixtures.forEach(collect)

  const map = allocateIds(seen, aliases, taken.ids)
  const replace = makeWalker({
    has: (id) => map.has(id),
    id: (id) => {
      const synthetic = map.get(id) ?? (isSyntheticId(id) ? id : undefined)
      if (synthetic === undefined) throw new Error("an id the first pass didn't see")
      return synthetic
    }
  }, taken)
  return fixtures.map(replace)
}
