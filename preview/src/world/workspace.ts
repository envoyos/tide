/**
 * Heavy's world, built from its cast: two accounts with a few hours of their own notes, their feeds, suggestions,
 * mentions and browsing, shaped into a day's session.
 * @stability unstable
 * @since 0.0.1
 */
import type { XPostId } from "@envoyos/tide-domain/Ids"

import { browsingOf } from "./browsing.ts"
import { type Cast, type CastAccount, freshAccount, NEW_PERSON } from "./cast.ts"
import { fillFeeds } from "./feed.ts"
import { ownPostsOf, shapeHeavy } from "./heavy.ts"
import { xId } from "./ids.ts"
import { hearFrom } from "./mentions.ts"
import { accountProfile, personProfile } from "./people.ts"
import { analyticsOf, countsOf, makePost, metricsOf } from "./posts.ts"
import { devicesOf } from "./security.ts"
import { heavySpend } from "./spend.ts"
import { accountRecordOf, newPersonWorld, type World } from "./World.ts"

const cast: Cast = {
  ...NEW_PERSON,
  scenario: "heavy",
  accounts: [
    {
      ...freshAccount(1),
      handle: "mayamakes",
      name: "Maya Okafor",
      followers: 4821,
      weekGain: 93,
      capture: "fresh",
      ageDays: 120,
      verified: true
    },
    {
      ...freshAccount(2),
      handle: "paperstudio",
      name: "Paper Studio",
      followers: 930,
      weekGain: 22,
      capture: "stale",
      ageDays: 64,
      topic: "design",
      colour: "#357adc",
      hue: 220
    }
  ]
}

// The last few hours of each account's own topic, every other one its own post. Each account writes its own words,
// so "All accounts" never lists one text twice.
const NOTES: Readonly<Record<CastAccount["topic"], ReadonlyArray<string>>> = {
  indie: [
    "The quickest part of shipping was writing the code. Finding the right default took three days.",
    "I switched from a blank canvas to one editable example. The first project now takes two minutes.",
    "How do you decide which support request becomes a feature?",
    "My favourite release this month was a keyboard shortcut.",
    "Three weeks of support requests fit on one page. That page is our roadmap.",
    "I tried moving setup to the first time you need it. Nobody missed the onboarding tour."
  ],
  launch: [
    "Launch day checklist: the email, the changelog, the pinned post. In that order.",
    "We launched on a Tuesday morning and the first hour was all friends. The second hour was the real test.",
    "What's the one thing you wish you'd prepared before your last launch?",
    "Wrote the launch post a week early. Rewrote it the night before. The early draft was better.",
    "A launch is a week, not a day. Day three brought more sign-ups than day one.",
    "The waitlist email that converted best was two sentences long."
  ],
  design: [
    "Spent the morning on empty states. They're the first screen most people see.",
    "We replaced four icon buttons with two labelled ones. Misclicks dropped by half.",
    "How do you keep your design files in sync with the shipped product?",
    "A type scale with five sizes covers everything we've shipped this year.",
    "Redrew the settings page as a list of plain sentences. Nobody asked where anything went.",
    "Contrast checks caught three greys in our palette that only looked fine on my monitor."
  ]
}

/**
 * Builds Heavy's world as of `now`, in `timeZone`: two accounts with their recent notes, eight suggestions each made
 * through `suggest`, the feeds, mentions, notifications and browsing logs, then shaped into a day's session. Every call
 * builds a new world from the same data.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export function workspace(
  now: number,
  timeZone: string,
  suggest: (world: World, account: string, kind: string, at: number) => void
) {
  const world: World = {
    ...newPersonWorld(now, timeZone),
    cast,
    accounts: cast.accounts.map((account) => accountRecordOf(cast, account, now)),
    devices: devicesOf(cast, cast.userId, now),
    spend: heavySpend(now)
  }

  for (const account of cast.accounts) {
    const feed: Array<XPostId> = []
    for (const [index, text] of NOTES[account.topic].entries()) {
      const own = index % 2 === 1
      const at = now - (index + 1) * 3_600_000
      const card = makePost({
        id: xId(5000 + account.n * 100 + index) as XPostId,
        author: own ? accountProfile(account, now) : personProfile(index, now),
        text,
        at,
        counts: countsOf(1500 + index * 547)
      })

      world.posts.set(card.post.id, {
        card,
        seenAt: at,
        seenBy: [account.id],
        own: own ? account.id : null,
        metrics: metricsOf(card.post, now),
        analytics: own ? analyticsOf(card.post, now) : [],
        surface: "profile",
        onTopic: true
      })

      if (!own) feed.push(card.post.id)
    }

    world.feeds.set(account.id, feed)

    for (const [index, kind] of ["post", "thread", "post", "reply", "quote", "post", "article", "post"].entries()) {
      suggest(world, account.id, kind, now - (index + 1) * 60_000)
    }
  }

  fillFeeds(world)

  for (const record of world.accounts) {
    const id = record.account.id
    const cardsOf = (ids: ReadonlyArray<XPostId>) => ids.map((post) => world.posts.get(post)!.card)
    const heard = hearFrom(world, record, cardsOf(ownPostsOf(world, id)))

    world.mentions.set(id, heard.mentions)
    world.notifications.set(id, heard.notifications)
    world.browsing.set(id, browsingOf(now, record, cardsOf(world.feeds.get(id) ?? []), heard.mentions))
  }

  return shapeHeavy(world)
}
