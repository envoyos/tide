/**
 * How each account stands with the world's people: who follows whom, and what passed between them, from the account's
 * log (what it did to them) and from their side (replies, mentions, likes and follows captured from X's notifications).
 * @stability unstable
 * @since 0.0.1
 */
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import { Interaction } from "@envoyos/tide-domain/people/Person"
import type { PersonSignals } from "@envoyos/tide-domain/people/SmartLists"
import type * as DateTime from "effect/DateTime"

import { interactionsFromAccount, readsByPerson } from "./activityLog.ts"
import type { CastAccount } from "./cast.ts"
import { accountXId, PEOPLE } from "./people.ts"
import { rolesOf } from "./roles.ts"
import type { AccountRecord, World } from "./World.ts"

const DAY = 86_400_000

/** What the lists count as recent, as on the server. */
const RECENT_DAYS = 21

/** A post's text as it shows: without the mention a reply starts with. */
const shown = (card: PostCard) =>
  Array.from(card.post.text).slice(card.post.displayRange[0], card.post.displayRange[1]).join("")

/**
 * Lists everything between `handle` and `account` both ways, newest first.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const interactionsOf = (world: World, account: AccountRecord, handle: string): ReadonlyArray<Interaction> => {
  const log = world.browsing.get(account.account.id)
  const mine = log === undefined ? [] : interactionsFromAccount(log)
    .filter((each) => each.handle === handle)
    .map((each) =>
      new Interaction({ direction: "fromAccount", kind: each.kind, at: each.at, post: each.post, text: each.text })
    )

  const mentions = (world.mentions.get(account.account.id) ?? []).filter((mention) =>
    mention.card.author?.handle === handle
  )
  const seen = new Set(mentions.map((mention) => mention.card.post.id))
  const notified = (world.notifications.get(account.account.id) ?? []).filter((notification) =>
    ["like", "follow", "repost"].includes(notification.kind) &&
    notification.actors.some((actor) => actor.handle === handle)
  )
  // People answering the account in a conversation, which no mention names.
  const answers = [...world.posts.values()].filter(({ card }) =>
    card.author?.handle === handle && card.post.replyTo?.userId === accountXId(account.cast) &&
    !seen.has(card.post.id)
  )

  const theirs = [
    ...mentions.map((mention) =>
      new Interaction({
        direction: "fromThem",
        kind: mention.kind === "replied" ? "reply" : mention.kind === "quoted" ? "quote" : "mention",
        at: mention.at,
        post: mention.card,
        text: shown(mention.card)
      })
    ),
    ...notified.map((notification) =>
      new Interaction({
        direction: "fromThem",
        kind: notification.kind,
        at: notification.at,
        post: notification.posts[0] ?? null,
        text: null
      })
    ),
    ...answers.map(({ card }) =>
      new Interaction({ direction: "fromThem", kind: "reply", at: card.post.createdAt, post: card, text: shown(card) })
    )
  ]

  return [...mine, ...theirs].sort((a, b) => b.at.epochMilliseconds - a.at.epochMilliseconds)
}

/**
 * Works out who follows whom between the world's `index`th person and an account, and when they last followed or
 * unfollowed it (epoch milliseconds, or `null`).
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const followsOf = (now: number, index: number, account: CastAccount) => {
  const onTopic = PEOPLE[index]!.topic === account.topic
  const inner = index === rolesOf(account).inner
  const followedBy = inner || (onTopic ? (index + account.n) % 2 === 0 : index % 5 === 0)

  return {
    follows: inner || onTopic && (index + account.n) % 3 !== 0,
    followedBy,
    followedAt: followedBy && !inner ? now - (index % 3 === 0 ? 2 : 90) * DAY : null,
    unfollowedAt: !followedBy && !inner && index % 4 === 1 ? now - 5 * DAY : null
  }
}

/**
 * Works out how the world's `index`th person stands with an account: on its topic they follow each other more. What
 * passed between them is exactly what the account's log and its mentions and notifications hold, the last three weeks
 * counted as recent, so a person's counts in the lists add up to their history.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const signalsOf = (world: World, index: number, account: AccountRecord): PersonSignals => {
  const person = PEOPLE[index]!
  const log = world.browsing.get(account.account.id)
  const recentFrom = world.now - RECENT_DAYS * DAY
  const all = interactionsOf(world, account, person.handle)

  const count = (direction: Interaction["direction"]) => {
    const theirs = all.filter((each) => each.direction === direction)
    const recent = theirs.filter((each) => each.at.epochMilliseconds >= recentFrom).length
    return { recent, earlier: theirs.length - recent }
  }

  const follows = followsOf(world.now, index, account.cast)

  return {
    ...follows,
    followers: person.followers,
    followersBefore: Math.round(person.followers * (index % 5 === 2 ? 0.85 : 0.98)),
    fromThem: count("fromThem"),
    fromAccount: count("fromAccount"),
    read: log === undefined ? 0 : readsByPerson(log, 2_000, recentFrom).get(person.handle) ?? 0,
    inNiche: person.topic === account.cast.topic
  }
}

/**
 * Finds the last time anything passed between the account and a person, or `null` when nothing did.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const lastInteractionOf = (world: World, account: AccountRecord, handle: string): DateTime.Utc | null =>
  interactionsOf(world, account, handle)[0]?.at ?? null
