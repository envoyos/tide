// Links in X's responses: their parts, and which of them are X's own structure.

/** The full link beside a shown one (`expanded_url`, or a quote's `expanded`). */
export const expandedOf = (parent: Readonly<Record<string, unknown>> | undefined): string | undefined => {
  const expanded = parent?.expanded_url ?? parent?.expanded
  return typeof expanded === "string" ? expanded : undefined
}

/** Host names X serves itself, kept in links. */
export const X_HOSTS: ReadonlySet<string> = new Set(["x.com", "twitter.com", "mobile.twitter.com", "mobile.x.com"])

/** Whether links to `host` keep their host: X's own, its media and short links. */
export const isXHost = (host: string): boolean =>
  X_HOSTS.has(host) || host === "t.co" || host.endsWith(".twimg.com") || host === "help.twitter.com" ||
  host === "help.x.com"

/** The first segment of x.com paths that are X's pages, not a profile. */
export const X_PAGES: ReadonlySet<string> = new Set([
  "2",
  "1.1",
  "account",
  "compose",
  "download",
  "explore",
  "hashtag",
  "home",
  "i",
  "intent",
  "jobs",
  "login",
  "logout",
  "messages",
  "notifications",
  "privacy",
  "search",
  "settings",
  "share",
  "tos"
])

/** Query keys kept on X's links: media sizes and formats, where a click came from. */
export const KEPT_QUERY: ReadonlySet<string> = new Set(["f", "format", "name", "src", "tag", "type"])

/** Query keys whose values are a search, replaced as text. */
export const TEXT_QUERY: ReadonlySet<string> = new Set(["q", "query", "text"])

/** A link's parts: scheme, host (as written), path, query; `undefined` host for a path alone. */
export const urlPartsOf = (value: string) => {
  const match = /^(?:([a-z][a-z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#.*)?$/i.exec(value)!
  return { scheme: match[1], authority: match[2], path: match[3] ?? "", query: match[4] }
}

/** A path segment's stem and its kept tail: a profile image's size and the file's extension. */
export const stemOf = (segment: string): { readonly stem: string; readonly tail: string } => {
  const match = /^(.+?)((?:_(?:normal|bigger|mini|reasonably_small|x96|\d+x\d+))?(?:\.[a-z0-9]{2,5})?)$/.exec(segment)
  return { stem: match?.[1] ?? segment, tail: match?.[2] ?? "" }
}

/** Whether a path segment on X's hosts is X's structure (`status`, `profile_images`, `avc1`, `1280x720`). */
export const isStructuralSegment = (segment: string): boolean =>
  /^[a-z][a-z0-9_.]*$/.test(segment) || /^\d+x\d+$/.test(segment) || /^\d{1,5}$/.test(segment)

/** `display_url` for a link X shows: the link without its scheme, cut with `…` where X cut it. */
export const displayOf = (expanded: string, display: string): string => {
  const bare = expanded.replace(/^[a-z]+:\/\//i, "").replace(/^www\./, "")
  if (!display.endsWith("…")) return bare
  return [...bare].slice(0, Math.max([...display].length - 1, 1)).join("") + "…"
}
