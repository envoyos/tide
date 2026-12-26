/**
 * Local examples for the preview: what the made-up accounts' suggestions and Ask's answers say.
 * @stability unstable
 * @since 0.0.1
 */
import type { Draft } from "@envoyos/tide-domain/suggestions/Draft"
import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"

import type { CastAccount } from "./cast.ts"

const PERSONAL = [
  "the hardest part of building for three x accounts is remembering which conversations i left halfway through. my inbox now starts with those.",
  "i moved one .every() after a .map() today. turns out i was waiting on the first post before asking for the second. painfully obvious once i added 300ms of latency.",
  "the first thing i check in a new dev tool is what happens when i hit ctrl+c halfway through the setup.",
  "one underrated use for a browser extension: save the post i spent 40 seconds reading and forgot to bookmark."
]

/**
 * The voice of every example: a developer building tide in public.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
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

/** The voice of the design account's examples: a studio writing about interface craft. */
const DESIGN = {
  posts: [
    "we tested the settings page with labels under every switch. people stopped asking what half of them did.",
    "the empty state is the first screen most people see. ours now shows one example to copy.",
    "we cut our palette from 14 greys to 6. nobody noticed, except the build got faster.",
    "a focus ring that only shows on one monitor isn't a focus ring. we checked ours on four."
  ],
  reasons: [
    "A before-and-after on labels is easy for other designers to try.",
    "Empty states are a common blind spot, so a concrete fix travels.",
    "A small number makes the palette story stick.",
    "Accessibility details from real testing earn saves."
  ],
  why: "A specific change from the studio's own work gives designers something to borrow.",
  title: "What fourteen greys taught us about a design system",
  parts: [
    "we counted the greys in our product and found fourteen, most of them one step apart.",
    "we kept six: two for text, two for borders, two for surfaces. every other grey became one of those.",
    "the pages look the same at a glance. the difference shows in the review: half the questions about colour went away."
  ],
  visual: "Show the fourteen greys as swatches above the six kept, with arrows from each old grey to its replacement.",
  brief: VOICE.brief
}

/** The voice an account's examples speak in, by the topic it writes about. */
const voiceOf = (topic: CastAccount["topic"]) => topic === "design" ? DESIGN : VOICE

/**
 * Picks a reply to a post with `text`: a reaction to a media-only post, else a question about its own words.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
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

/**
 * Picks an example suggestion of `kind` for an account writing about `topic`, answering `target` (a post's text) when
 * it is a reply or a quote. `index` picks among the voice's example posts.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export function exampleFor(
  kind: SuggestionKind,
  target: string,
  index: number,
  topic: CastAccount["topic"]
): { draft: Draft; why: string } {
  const { posts, reasons, title, parts, visual, why } = voiceOf(topic)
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
