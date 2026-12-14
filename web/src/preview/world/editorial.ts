// Local examples for the preview: what the made-up accounts' suggestions and Ask's answers say.
import type { Draft } from "@envoyos/tide-domain/suggestions/Draft"
import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"

const PERSONAL = [
  "the hardest part of building for three x accounts is remembering which conversations i left halfway through. my inbox now starts with those.",
  "i moved one .every() after a .map() today. turns out i was waiting on the first post before asking for the second. painfully obvious once i added 300ms of latency.",
  "the first thing i check in a new dev tool is what happens when i hit ctrl+c halfway through the setup.",
  "one underrated use for a browser extension: save the post i spent 40 seconds reading and forgot to bookmark."
]

/** The voice of every example: a developer building tide in public. */
export const VOICE = {
  posts: PERSONAL,
  reasons: [
    "Start with the problem that made you build the inbox.",
    "The 300ms delay is a debugging trick other developers can try.",
    "Ask tool authors what happens when setup stops halfway through.",
    "A missed bookmark explains the value of reading history."
  ],
  why: "A concrete detail from building tide gives other developers something to try.",
  title: "How one slow request turned into a slow page",
  parts: [
    "i added a 300ms delay to my local api and watched a page take several seconds to load.",
    "the readiness check stopped at the first unfinished request. that also meant the next request never started.",
    "reading every post first and checking readiness second let the requests run together. the giveaway was the staircase in the network tab."
  ],
  visual:
    "Compare two network traces at the same scale. Put the staggered requests above the parallel ones and mark when the first reply appears.",
  brief:
    "People keep asking how you track conversations across accounts. Start with the one you nearly lost, then share the small change that fixed it."
}

/** A reply to a post with `text`: a reaction to a media-only post, else a question about its own words. */
export const replyFor = (text: string) => {
  if (!text.replace(/@\w+/g, "").trim()) return { angle: "🫡", why: "A reaction is enough for a media-only post." }
  const excerpt = text.replace(/https?:\/\/\S+|@\w+/g, "").trim().split(/[.!?\n]/)[0]
  return excerpt && excerpt.length > 10 && excerpt.length < 90 ?
    {
      angle: `“${excerpt}” caught my attention. what led you to that?`,
      why: "Pick up on their wording and ask for the story behind it."
    } :
    { angle: "which part would you try first?", why: "Ask for a concrete starting point." }
}

/** An example suggestion of `kind`, answering `target` (a post's text) when it is a reply or a quote. */
export function exampleFor(
  kind: SuggestionKind,
  target: string,
  index: number
): { draft: Draft; why: string } {
  const { posts, reasons, title, parts, visual, why } = VOICE
  const reply = replyFor(target)
  switch (kind) {
    case "reply":
    case "mentionReply":
      return { draft: { kind, angle: reply.angle }, why: reply.why }
    case "quote":
      return { draft: { kind, text: reply.angle }, why: reply.why }
    case "post":
      return { draft: { kind, text: posts[index % posts.length]! }, why: reasons[index % posts.length]! }
    case "thread":
      return { draft: { kind, parts: parts.map((text) => ({ text })) }, why }
    case "videoIdea":
      return {
        draft: { kind, hook: parts[0]!, beats: [parts[1]!, parts[2]!], length: "45 seconds" },
        why: "Show the two states side by side so the difference is visible."
      }
    case "article":
      return { draft: { kind, title, parts: parts.map((text) => ({ text })) }, why }
    case "visual":
      return {
        draft: { kind, brief: visual, caption: title },
        why: "The sequence is easier to follow in one annotated image."
      }
  }
}
