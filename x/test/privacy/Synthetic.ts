// The synthetic values that stand in for captured ones in the fixtures, and the checks that tell them from real ones.
// Every generator draws from a seed that never depends on the captured value, so an output reveals only its length
// and shape.

const fnv1a = (text: string): number => {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** A deterministic random source: draws an integer below `bound`, the same sequence for the same seed. */
export type Random = (bound: number) => number

/** The random source for `seed` (mulberry32). */
export const randomFor = (seed: string): Random => {
  let state = fnv1a(seed)
  return (bound) => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) % bound
  }
}

// X's Snowflake ids: milliseconds since X's epoch, above 22 bits of machine and sequence. A synthetic id keeps a time
// and sets those 22 bits to MARKER, which tells it from a real one.
const EPOCH = 1_288_834_974_657
const MARKER = 0x3ff0a5n
const LOW_BITS = 0x3fffffn

/** The pseudonyms of the first anonymization, kept so other packages' tests still name the same account. */
export const PLACEHOLDERS = {
  ids: new Set(["1000000000000000001"]),
  handles: new Set(["sample123"]),
  names: new Set(["Morgan Lee"]),
  hosts: new Set(["example.org"])
} as const

/** Whether `id` is a synthetic X id (or the placeholder account's). */
export const isSyntheticId = (id: string): boolean =>
  PLACEHOLDERS.ids.has(id) || (/^[1-9][0-9]{0,19}$/.test(id) && (BigInt(id) & LOW_BITS) === MARKER)

/** The milliseconds a Snowflake id holds, or `undefined` when `id` isn't one from X's years. */
export const snowflakeMillis = (id: string): number | undefined => {
  if (!/^[1-9][0-9]{14,19}$/.test(id)) return undefined
  const value = BigInt(id)
  if (value >= 1n << 63n) return undefined
  const ms = Number(value >> 22n) + EPOCH
  return ms >= Date.UTC(2010, 10, 4) && ms < Date.UTC(2031, 0, 1) ? ms : undefined
}

/** The synthetic id made at `ms`; ids from before X's Snowflakes take `EPOCH + n`, a small number. */
export const syntheticIdAt = (ms: number): string => String((BigInt(ms - EPOCH) << 22n) | MARKER)

/** Where ids from before Snowflakes start: their order, from X's epoch. */
export const LEGACY_START = EPOCH

const CONSONANTS = "bdfgklmnprstvz"
const VOWELS = "aeiou"
const ALPHANUMERIC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

// Letters, and the marks that join them, but not the selectors and keycaps that belong to emoji.
const LETTER_SOURCE = "[[\\p{L}\\p{M}]--[\\uFE00-\\uFE0F\\u20E3\\u{E0100}-\\u{E01EF}]]"

/** A run of letters (any script). */
export const letterRun = (): RegExp => new RegExp(`${LETTER_SOURCE}+`, "gv")

/** Whether `text` holds a letter. */
export const hasLetter = (text: string): boolean => new RegExp(LETTER_SOURCE, "v").test(text)

/**
 * Letters for `run`: as many code points, consonants and vowels in turn, each upper case where the original was. A
 * code point count, not UTF-16 units, is what X's entity indices count.
 */
export const syntheticLetters = (run: string, random: Random): string => {
  let vowel = random(2) === 0
  let out = ""
  for (const original of run) {
    const pool = vowel ? VOWELS : CONSONANTS
    const letter = pool[random(pool.length)]!
    out += /\p{Lu}/u.test(original) ? letter.toUpperCase() : letter
    vowel = !vowel
  }
  return out
}

/** Whether a run of letters is synthetic: only the synthetic alphabet, consonants and vowels in turn. */
export const isSyntheticLetters = (run: string): boolean => {
  let previous: boolean | undefined
  for (const letter of run.toLowerCase()) {
    const vowel = VOWELS.includes(letter)
    if (!vowel && !CONSONANTS.includes(letter)) return false
    if (previous === vowel) return false
    previous = vowel
  }
  return true
}

/** `length` random digits after a `0`, which no real number of that length starts with. */
export const syntheticDigits = (length: number, random: Random): string => {
  let out = "0"
  while (out.length < length) out += String(random(10))
  return out
}

/** Whether a run of digits may stay: a short number, a synthetic id or synthetic digits. */
export const isSyntheticDigits = (digits: string): boolean =>
  digits.length <= 6 || digits.startsWith("0") || isSyntheticId(digits)

/**
 * An opaque token as long as `original` (its base64 padding kept): `Zz` and a digit, so it never reads as a word, then
 * letters, with a digit at most every third character so no long number appears in it.
 */
export const syntheticOpaque = (original: string, random: Random): string => {
  const padding = /=*$/.exec(original)![0]
  let out = `Zz${random(10)}`
  while (out.length < original.length - padding.length) {
    out += ALPHANUMERIC[random(out.length % 3 === 0 ? ALPHANUMERIC.length : 52)]
  }
  return out.slice(0, Math.max(original.length - padding.length, 0)) + padding
}

/** Whether `token` is a synthetic opaque token. */
export const isSyntheticOpaque = (token: string): boolean => token.startsWith("Zz")

/** A host on the reserved `example.com` domain, named with synthetic letters. */
export const syntheticHost = (random: Random): string =>
  `${syntheticLetters("x".repeat(4 + random(5)), random)}.example.com`

/** Whether `host` is synthetic or a placeholder's. */
export const isSyntheticHost = (host: string): boolean => {
  if (PLACEHOLDERS.hosts.has(host)) return true
  const label = /^([a-z]+)\.example\.com$/.exec(host)?.[1]
  return label !== undefined && isSyntheticLetters(label)
}

/** The one flag synthetic text uses for any flag emoji: 🇺🇳. */
export const SYNTHETIC_FLAG = "\u{1F1FA}\u{1F1F3}"

/** A flag emoji: two regional indicators. */
export const FLAG = /[\u{1F1E6}-\u{1F1FF}]{2}/gu
