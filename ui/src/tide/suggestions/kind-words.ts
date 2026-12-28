import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"

/** What each kind of suggestion is called where one is listed. */
export const KIND_WORDS: Readonly<Record<SuggestionKind, string>> = {
  reply: "Reply",
  mentionReply: "Reply to a mention",
  post: "Post",
  thread: "Thread",
  quote: "Quote",
  article: "Article",
  videoIdea: "Video idea",
  visual: "Visual"
}
