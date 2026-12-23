import { entitiesOf } from "@envoyos/tide-domain/text/Entities"

/** A run of a draft's text as X will show it: plain, or an entity X colours and links. */
export interface DraftPart {
  readonly kind: "text" | "url" | "mention" | "hashtag" | "cashtag"
  /** What is shown: a link without its scheme and cut as X cuts it, everything else as typed. */
  readonly text: string
}

/** X shows a link without `https://` or `www.`, cut to 25 characters and an ellipsis. */
const URL_SHOWN = 25

const shownUrl = (url: string): string => {
  const bare = url.replace(/^https?:\/\//iu, "").replace(/^www\./iu, "")
  return bare.length > URL_SHOWN ? `${bare.slice(0, URL_SHOWN)}…` : bare
}

/**
 * A draft cut into the runs X will colour, found by the domain's `entitiesOf` (the rules `postLength` counts by):
 * links (shown without the scheme, cut at 25 characters), mentions, hashtags and cashtags; everything else is plain
 * text, line breaks kept. A link's closing punctuation stays text.
 */
export const draftTextParts = (text: string): ReadonlyArray<DraftPart> => {
  const parts: Array<DraftPart> = []
  let cursor = 0
  for (const entity of entitiesOf(text)) {
    if (entity.start > cursor) parts.push({ kind: "text", text: text.slice(cursor, entity.start) })
    const shown = text.slice(entity.start, entity.end)
    parts.push({ kind: entity.kind, text: entity.kind === "url" ? shownUrl(shown) : shown })
    cursor = entity.end
  }
  if (text.length > cursor) parts.push({ kind: "text", text: text.slice(cursor) })
  return parts
}
