/**
 * What the panel does to the world: a suggestion arrives, captures go stale, the waiting suggestions are skipped, a
 * scheduled post goes out, an account with nothing captured is added. Each takes the time it was made at, so a reload
 * plays it the same.
 * @stability unstable
 * @since 0.0.1
 */
import { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { textOf } from "@envoyos/tide-domain/suggestions/Draft"
import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"
import { effectiveDraft } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import * as DateTime from "effect/DateTime"

import { defineAction } from "../store.ts"
import { nextPeak } from "./audience.ts"
import { freshAccount } from "./cast.ts"
import { exampleFor } from "./editorial.ts"
import { xId } from "./ids.ts"
import { createSuggestion, type Move, moveSuggestion, type NewSuggestion } from "./moves.ts"
import { accountProfile } from "./people.ts"
import { analyticsOf, countsOf, makePost, metricsOf } from "./posts.ts"
import { nextNumber } from "./sequence.ts"
import { createAccount } from "./setup.ts"
import { AGENT_DEVICE } from "./suggestions.ts"

const HOUR = 3_600_000

/**
 * What tide suggests of each kind when the panel makes one arrive.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ARRIVALS: Readonly<Record<SuggestionKind, string>> = {
  reply: "Reply",
  mentionReply: "Reply to a mention",
  quote: "Quote",
  post: "Post",
  thread: "Thread",
  visual: "Visual",
  videoIdea: "Video idea",
  article: "Article"
}

/**
 * A suggestion of `kind` arrives for an account (the first when `account` is null), made at `at`. A reply, quote or
 * mention reply arrives only when the account has a post to answer.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const arriveSuggestion = defineAction("arriveSuggestion", (world, account, kind, at) => {
  const record = world.accounts.find((each) => account === null || each.account.id === account) ?? world.accounts[0]
  if (record === undefined) return []

  const made = Number(at)
  const chosen = String(kind) as SuggestionKind
  const answers = chosen === "reply" || chosen === "quote" || chosen === "mentionReply"
  const target = chosen === "mentionReply"
    ? world.mentions.get(record.account.id)?.[0]?.card.post.id
    : world.feeds.get(record.account.id)?.[0]
  if (answers && target === undefined) return []

  const input: NewSuggestion = {
    account: record.account.id,
    kind: chosen,
    ...exampleFor(
      chosen,
      target === undefined ? "" : world.posts.get(target)?.card.post.text ?? "",
      world.suggestions.length,
      record.cast.topic
    ),
    by: { kind: "cycle", deviceId: AGENT_DEVICE },
    // An original names one of the account's next few audience peaks, as the real best times would.
    ...(answers ?
      { targetPostId: target!, expiresAt: made + 2 * HOUR } :
      { suggestedAt: nextPeak(record.cast.n, made, world.settings.timeZone, world.suggestions.length % 3) })
  }

  return createSuggestion.def.apply(world, JSON.stringify(input), made)
})

/**
 * Every account's last capture set at `at`: fresh (minutes ago), stale (three days ago) or never.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const setCapture = defineAction("setCapture", (world, state, at) => {
  const now = Number(at)
  for (const record of world.accounts) {
    record.lastCaptureAt = state === "fresh" ? now - 5 * 60_000 : state === "stale" ? now - 3 * 24 * HOUR : null
    record.analyticsAt = record.lastCaptureAt === null ? null : record.lastCaptureAt - 20 * HOUR
  }

  return [LiveEvent.cases.Changed.make({ change: "capture.parsed" })]
})

/**
 * Every suggestion waiting for a decision is skipped at `at`, so Home shows its empty state.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const clearInbox = defineAction("clearInbox", (world, at) => {
  const waiting = world.suggestions.filter((record) => record.suggestion.status === "proposed")
  const skip: Move = { _tag: "skip", reasons: ["other"] }

  return waiting.flatMap((record) =>
    moveSuggestion.def.apply(world, record.suggestion.id, JSON.stringify(skip), at) ?? []
  )
})

/**
 * The soonest scheduled post goes out at `at`: the capture shows it on X and tide matches it to its suggestion.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const publishNext = defineAction("publishNext", (world, at) => {
  const next = world.suggestions
    .map((record) => record.suggestion)
    .filter((suggestion) => suggestion.status === "scheduled")
    .sort((a, b) => a.scheduledAt!.epochMilliseconds - b.scheduledAt!.epochMilliseconds)[0]
  const record = world.accounts.find((each) => each.account.id === next?.accountId)
  if (next === undefined || record === undefined) return []

  const posted = Number(at)
  const card = makePost({
    id: xId(500_000 + nextNumber(world)) as XPostId,
    author: accountProfile(record.cast, world.now),
    text: textOf(effectiveDraft(next)),
    at: posted,
    counts: countsOf(0)
  })

  world.posts.set(card.post.id, {
    card,
    seenBy: [record.account.id],
    surface: "profile",
    seenAt: posted,
    own: record.account.id,
    metrics: metricsOf(card.post, posted),
    analytics: analyticsOf(card.post, posted),
    onTopic: true
  })

  // Posted when it was due, so the plan shows it posted rather than late.
  const index = world.suggestions.findIndex((each) => each.suggestion.id === next.id)
  world.suggestions[index] = {
    ...world.suggestions[index]!,
    suggestion: new Suggestion({ ...next, scheduledAt: DateTime.makeUnsafe(posted) })
  }

  const post: Move = {
    _tag: "post",
    postId: card.post.id,
    postedAt: posted,
    match: { by: next.kind === "thread" ? "thread" : "text", similarity: 1, confidence: "sure" }
  }

  return moveSuggestion.def.apply(world, next.id, JSON.stringify(post), posted) ?? []
})

/**
 * An account added that the extension hasn't captured yet: its empty states.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const addEmptyAccount = defineAction("addEmptyAccount", (world) => {
  const n = Math.max(0, ...world.accounts.map((record) => record.cast.n)) + 1
  const { colour, handle } = freshAccount(n)

  return createAccount.def.apply(world, JSON.stringify({ handle, colour }))
})
