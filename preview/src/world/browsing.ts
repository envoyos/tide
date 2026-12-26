/**
 * What each Heavy account did on X over six weeks, as the extension would have logged it: a few sessions a day this
 * week and one every other day before it, each a run of posts read or glanced at, posts and profiles opened, links
 * followed, videos played, searches and the likes, bookmarks, replies and reposts in between. Seeded per account and
 * read from the world's own feed and mentions, so Activity, the library's "did" filters, Saved and the People lists all
 * read the same log.
 * @stability unstable
 * @since 0.0.1
 */
import type { ActivityItem } from "@envoyos/tide-domain/activity/Activity"
import { BrowsingSession } from "@envoyos/tide-domain/activity/Activity"
import { engagedShare, sessionStyle } from "@envoyos/tide-domain/activity/BrowsingSessions"
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import type { Mention } from "@envoyos/tide-domain/mentions/Mention"
import * as DateTime from "effect/DateTime"

import type { Browsing } from "./activityLog.ts"
import { PEOPLE } from "./people.ts"
import { rolesOf } from "./roles.ts"
import { between, seeded } from "./seeded.ts"
import type { AccountRecord } from "./World.ts"

const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** A pause longer than this ends a session, as on the server. */
const SESSION_GAP_MS = 10 * MINUTE

/** What counts as engaging with a post, as on the server. */
const ENGAGING: ReadonlyArray<string> = ["like", "repost", "reply", "quote", "bookmark", "share"]

const ANSWERS = [
  "Thank you! It took about three weekends, most of it on the empty state.",
  "Good question. I'll write up the numbers this week.",
  "Ha, yes. The second try is always the one that sticks.",
  "Appreciate it. Happy to share the template if it helps.",
  "We measured it for a month before and after: about 20% fewer tickets."
]

const REPLIES = [
  "This is the part most people skip. Thanks for writing it down.",
  "Saved. We're about to do the same migration.",
  "How did you pick the price point?",
  "The before and after here is so clear.",
  "We saw the same thing. Plain text wins.",
  "Would love a follow-up on what didn't work."
]

const SEARCHES: Readonly<Record<AccountRecord["cast"]["topic"], ReadonlyArray<string>>> = {
  indie: ["pricing page", "effect typescript", "onboarding emails", "postgres advisory lock", "from:anabuilds mrr"],
  launch: ["product hunt launch", "launch checklist", "waitlist", "annual plan discount", "demo video"],
  design: ["design tokens", "focus ring", "variable fonts", "dashboard grid", "icon set"]
}

/** A post's author as the log keys people: their handle. */
const authorOf = (card: PostCard) => card.author?.handle

/**
 * Builds the account's log from its feed (newest first) and its mentions: reads and actions only on posts already up,
 * never engaging with the people it only reads or never answers, nothing with the cold one in the last three weeks, a
 * reply to every mention marked answered, and the posts it reads but never answers read at least once a day. Seeded per
 * account, so the same inputs give the same log.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const browsingOf = (
  now: number,
  record: AccountRecord,
  feed: ReadonlyArray<PostCard>,
  mentions: ReadonlyArray<Mention>
): Browsing => {
  const random = seeded(9_000 + record.cast.n)
  const roles = rolesOf(record.cast)
  const handleOf = (index: number) => PEOPLE[index]!.handle
  const quiet = new Set([handleOf(roles.reader), handleOf(roles.unanswered)])
  const cold = handleOf(roles.cold)
  const coldUntil = now - 22 * DAY

  const canEngage = (card: PostCard, at: number) => {
    const handle = authorOf(card)
    return handle !== undefined && !quiet.has(handle) && (handle !== cold || at < coldUntil)
  }

  const items: Array<ActivityItem> = []
  const upBy = (at: number) => feed.filter((card) => card.post.createdAt.epochMilliseconds < at - 5 * MINUTE)
  const action = (at: number, kind: "like" | "bookmark" | "repost" | "quote" | "reply" | "unlike", card: PostCard) =>
    items.push({
      kind: "action",
      at: DateTime.makeUnsafe(at),
      action: kind,
      post: card,
      person: null,
      text: kind === "reply" ? REPLIES[between(random, 0, REPLIES.length - 1)]! : null
    })
  const read = (at: number, card: PostCard, dwellMs: number) =>
    items.push({ kind: "read", at: DateTime.makeUnsafe(at), dwellMs, post: card })
  const liked = new Set<string>()

  const session = (start: number, length: number, dense: boolean) => {
    let at = start
    const available = upBy(start)
    if (available.length === 0) return

    if (dense && random() < 0.3) {
      const searches = SEARCHES[record.cast.topic]
      items.push({
        kind: "search",
        at: DateTime.makeUnsafe(at),
        query: searches[between(random, 0, searches.length - 1)]!,
        product: random() < 0.5 ? "Top" : "Latest"
      })

      at += between(random, 10, 40) * SECOND
      const found = available[between(random, 0, Math.min(5, available.length - 1))]!
      items.push(click(at, "openPost", found))
      at += between(random, 5, 30) * SECOND
    }

    for (let step = 0; step < length && at < now - MINUTE; step++) {
      // Newer posts come up far more often than old ones.
      const card = available[Math.floor(random() ** 2 * available.length)]!
      const lingered = random() < 0.45
      const dwellMs = lingered ? between(random, 2_500, 45_000) : between(random, 400, 1_900)

      read(at, card, dwellMs)
      at += dwellMs + between(random, 2, 20) * SECOND

      const video = card.post.media.find((media) => media.kind === "video")
      if (video !== undefined && video.kind !== "photo" && random() < 0.7) {
        const durationS = (video.durationMs ?? 60_000) / 1000
        const ended = random() < 0.35
        const furthestS = ended ? durationS : Math.round(durationS * (0.15 + random() * 0.7) * 10) / 10
        items.push({
          kind: "video",
          at: DateTime.makeUnsafe(at),
          post: card,
          plays: random() < 0.2 ? 2 : 1,
          furthestS,
          durationS,
          ended
        })
        at += Math.min(furthestS, 240) * SECOND
      }

      if (card.post.card?.url != null && random() < 0.5) {
        items.push({ ...click(at, "externalLink", card), href: card.post.card.url })
        at += between(random, 30, 180) * SECOND
      }

      if (lingered && random() < 0.25) {
        items.push(click(at, random() < 0.75 ? "openPost" : "openProfile", card))
        at += between(random, 5, 40) * SECOND
      }

      if (!lingered || !canEngage(card, at)) continue

      const roll = random()
      const kind = roll < 0.34 ? "like" : roll < 0.42 ? "bookmark" : roll < 0.48 ? "reply" : roll < 0.52 ?
        "repost" :
        roll < 0.535
        ? "quote"
        : undefined

      if (kind === undefined) continue
      if (kind === "like" && liked.has(card.post.id)) continue
      if (kind === "like") liked.add(card.post.id)

      action(at, kind, card)
      at += between(random, 3, 60) * SECOND

      // Now and then a like taken back a moment later.
      if (kind === "like" && random() < 0.05) {
        action(at, "unlike", card)
        liked.delete(card.post.id)
        at += between(random, 3, 20) * SECOND
      }
    }
  }

  const click = (at: number, kind: "openPost" | "openProfile" | "externalLink", card: PostCard) => ({
    kind: "click" as const,
    at: DateTime.makeUnsafe(at),
    click: kind,
    post: card,
    href: kind === "openProfile" ? `https://x.com/${card.author?.handle ?? ""}` : null,
    label: kind === "openProfile" ? card.author?.name ?? null : null
  })

  // This week: a session in the morning, at lunch, in the evening and late, the latest ending before now.
  for (let day = 0; day < 7; day++) {
    for (const hoursAgo of [0.9, 4.5, 9.25, 13.5]) {
      const start = now - day * DAY - hoursAgo * HOUR - between(random, 0, 25) * MINUTE
      session(start, between(random, 6, 22), true)
    }

    // The person it reads and never answers, read every day.
    const theirs = upBy(now - day * DAY - 2 * HOUR).find((card) => authorOf(card) === handleOf(roles.reader))
    if (theirs !== undefined) read(now - day * DAY - 2 * HOUR, theirs, between(random, 4_000, 14_000))
  }

  // The five weeks before: a shorter session every other day.
  for (let day = 7; day < 44; day += 2) {
    session(now - day * DAY - between(random, 2, 12) * HOUR, between(random, 3, 8), false)
  }

  // The person it is close to: something of theirs liked or answered on three days this week.
  for (const day of [0, 2, 4]) {
    const at = now - day * DAY - 6 * HOUR
    const theirs = upBy(at).find((card) => authorOf(card) === handleOf(roles.inner))
    if (theirs === undefined) continue

    read(at - 40 * SECOND, theirs, between(random, 8_000, 30_000))
    action(at, day === 2 ? "reply" : "like", theirs)
  }

  // Every answered mention, answered within a couple of hours.
  for (const mention of mentions) {
    if (!mention.answered) continue

    const at = Math.min(now - 2 * MINUTE, mention.at.epochMilliseconds + between(random, 6, 120) * MINUTE)
    read(at - 50 * SECOND, mention.card, between(random, 5_000, 20_000))
    items.push({
      kind: "action",
      at: DateTime.makeUnsafe(at),
      action: "reply",
      post: mention.card,
      person: null,
      text: ANSWERS[between(random, 0, ANSWERS.length - 1)]!
    })
  }

  items.sort((a, b) => b.at.epochMilliseconds - a.at.epochMilliseconds)
  return { sessions: sessionsOf(items), items, earlierBookmarks: new Set(feed.slice(-2).map((card) => card.post.id)) }
}

/** The log's items (newest first) cut into sessions at every pause longer than the server's gap, newest first. */
const sessionsOf = (items: ReadonlyArray<ActivityItem>): ReadonlyArray<BrowsingSession> => {
  const sessions: Array<BrowsingSession> = []
  let run: Array<ActivityItem> = []

  const close = () => {
    if (run.length === 0) return

    const read = run.filter((item) => item.kind === "read").length
    const engaged = run.filter((item) => item.kind === "action" && ENGAGING.includes(item.action)).length
    const pages = 1 +
      run.filter((item) => item.kind === "search" || item.kind === "click" && item.click !== "externalLink")
        .length
    const counts = { read, engaged }

    sessions.push(
      new BrowsingSession({
        startedAt: run.at(-1)!.at,
        endedAt: run[0]!.at,
        pages,
        read,
        engaged,
        style: sessionStyle(counts),
        engagedShare: engagedShare(counts)
      })
    )

    run = []
  }

  for (const item of items) {
    const last = run.at(-1)
    if (last !== undefined && last.at.epochMilliseconds - item.at.epochMilliseconds > SESSION_GAP_MS) close()
    run.push(item)
  }

  close()

  return sessions
}
