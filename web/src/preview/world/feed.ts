/**
 * What the world's people posted over the last weeks, on each topic: the posts Heavy's accounts scrolled past, read,
 * opened and answered. Some carry a link card or a video, so the activity log has links to open and videos to watch.
 * Each post is made once and seen by every account whose feed has its topic.
 * @stability unstable
 * @since 0.0.1
 */
import type { XPostId } from "@envoyos/tide-domain/Ids"
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import type { XCard, XMedia } from "@envoyos/tide-domain/x/XPost"

import { photoOf } from "./art.ts"
import type { CastAccount } from "./cast.ts"
import { xId } from "./ids.ts"
import { peopleOn, personProfile } from "./people.ts"
import { countsOf, makePost, metricsOf } from "./posts.ts"
import type { World } from "./World.ts"

const HOUR = 3_600_000
const DAY = 24 * HOUR

type Topic = CastAccount["topic"]

interface Written {
  readonly text: string
  readonly link?: { readonly domain: string; readonly title: string; readonly description: string }
  /** A video's length in seconds. */
  readonly video?: number
}

const WRITTEN: Readonly<Record<Topic, ReadonlyArray<Written>>> = {
  indie: [
    {
      text: "Month 14 of the form builder: $9.4k MRR. The biggest jump came from a plain pricing page, not a feature."
    },
    { text: "Rewrote our onboarding email in plain text. Replies went from 2 a week to 11." },
    {
      text: "I wrote up how we moved billing off cron jobs and onto a queue. https://t.co/q8billing",
      link: {
        domain: "kofi.dev",
        title: "Moving billing off cron",
        description: "What broke, what we kept and the three alerts we added."
      }
    },
    { text: "Unpopular opinion: your changelog is the best marketing page you have." },
    { text: "Shipped dark mode. Support tickets about eye strain: 0 → 0. Tweets about dark mode: 40." },
    {
      text: "Recorded a 6 minute walkthrough of my deploy script, warts and all.",
      video: 372
    },
    { text: "If your app needs a tour, the first screen is doing too much." },
    { text: "Typed errors caught two bugs in review this week that our tests didn't." },
    { text: "Raised prices 30% for new customers. Churn for the cohort is the same so far. Week 6." },
    {
      text: "The boring checklist I run before every launch. https://t.co/l4unchlist",
      link: {
        domain: "anaruiz.co",
        title: "My launch checklist",
        description: "Twenty items, most of them about the email you forget to send."
      }
    },
    { text: "Today's whole win: a migration that ran in 4 seconds instead of 40 minutes." },
    { text: "Customers don't read release notes. They read the error message they hit." },
    { text: "Three products, one pays rent. The one that pays rent is the one I almost didn't launch." },
    { text: "Postgres advisory locks solved a problem I'd been solving badly for a year." },
    {
      text: "Live-coding a schema migration with zero downtime, the full 20 minutes.",
      video: 1210
    },
    { text: "Small teams win on reply time. Our median first reply is 9 minutes and customers mention it." },
    { text: "What's one tool you removed this year and didn't miss?" },
    { text: "Wrote my first Effect layer today. Took an hour to get it and five minutes to like it." },
    { text: "The teacher tool hit 1,000 classrooms. No ads, just teachers telling teachers." },
    { text: "A bug report with a screenshot is worth ten without. Add the button." }
  ],
  launch: [
    { text: "Launch teardown: the product with the shortest headline won the day. Again." },
    {
      text: "I charted 200 Product Hunt launches by hour. Posting before 3am PT still wins. https://t.co/ph200",
      link: {
        domain: "beasantos.io",
        title: "200 launches by the hour",
        description: "When the top five went live, and how fast they climbed."
      }
    },
    { text: "Your launch tweet needs one screenshot, one sentence and one link. Not a thread." },
    { text: "Pricing page test: removing the free tier raised paid signups 18%." },
    {
      text: "60 seconds on why your demo video should start with the result.",
      video: 61
    },
    { text: "Launched 11 times. The two that won both had a waitlist of people who'd already paid." },
    { text: "Stop announcing features. Announce what someone can now do." },
    { text: "A 4-person SaaS doesn't need a launch week. It needs one good Tuesday." },
    { text: "Growth for dev tools is docs, then examples, then everything else." },
    {
      text: "Teardown thread: why this API launch got 2,000 signups in a day. https://t.co/apiwin",
      link: {
        domain: "ravi.fyi",
        title: "Anatomy of a 2,000-signup day",
        description: "The landing page, the post and the follow-up email, annotated."
      }
    },
    { text: "If you can't explain the launch in one line, the launch isn't ready." },
    { text: "Founders underrate the second launch. Same product, better story, double the traffic." },
    { text: "What's the best launch post you've seen this year? Looking for examples for Tuesday." },
    { text: "Annual plans at a 20% discount fund our next three months. Do the boring maths." }
  ],
  design: [
    { text: "Design tokens are a contract. Name them for intent, not for colour." },
    {
      text: "A quick tour of our new spacing scale and why it stops at 12 steps.",
      video: 148
    },
    { text: "Kerning the word 'Wave' is a personality test." },
    { text: "Motion should explain where something came from. If it doesn't, cut it." },
    {
      text: "Wrote about the grid we use for dense dashboards. https://t.co/gr1ddense",
      link: {
        domain: "yuki.design",
        title: "A grid for dense dashboards",
        description: "Eight columns, two gutters and one rule for exceptions."
      }
    },
    { text: "Every icon set needs a 'this is a bad idea' icon. Ours is a tiny cactus." },
    { text: "Empty states are the first screen most people see. Design them first." },
    { text: "Small UI kit drop: 40 icons at 16 and 20 px, both strokes." },
    { text: "Calm interfaces come from fewer colours, not softer ones." },
    { text: "We cut our button variants from 14 to 5. Nobody asked where the other nine went." },
    {
      text: "Variable fonts, explained in 3 minutes with one slider.",
      video: 186
    },
    { text: "If two things look the same, they should behave the same. Design systems in one line." },
    { text: "Shipping a type specimen site this week. The hardest part was the tagline." },
    { text: "What's your favourite focus ring? Show me. I'm collecting." }
  ]
}

/**
 * Lists the topics an account's feed carries: its own, and launch talk (or indie talk, when launch is its own).
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const feedTopics = (topic: Topic): ReadonlyArray<Topic> => [topic, topic === "launch" ? "indie" : "launch"]

const ID_BASE = 20_000
const TOPICS: ReadonlyArray<Topic> = ["indie", "launch", "design"]

// Newest first, after the notes the feed opens with: about two in three in the last week, the rest over the five
// weeks before it.
const ageOf = (index: number, count: number) => {
  const recent = Math.ceil(count * 0.65)

  return index < recent ?
    6 * HOUR + (index / recent) * 7 * DAY :
    8 * DAY + ((index - recent) / Math.max(1, count - recent)) * 37 * DAY
}

const cardOf = (link: NonNullable<Written["link"]>, url: string, hue: number): XCard => ({
  kind: "summary_large_image",
  url,
  title: link.title,
  description: link.description,
  domain: link.domain,
  image: { url: photoOf(link.title, hue), width: 1200, height: 675, altText: null }
})

const videoOf = (seconds: number, key: string, hue: number): XMedia => ({
  kind: "video",
  mediaKey: `7_${key}`,
  posterUrl: photoOf("", hue),
  width: 1280,
  height: 720,
  altText: null,
  durationMs: seconds * 1000,
  variants: [{ url: `https://video.example.com/${key}.mp4`, contentType: "video/mp4", bitrate: 2_176_000 }]
})

/**
 * Adds every topic's posts by the world's people to the world's posts and to the end of each account's feed (newest
 * first), seen by the accounts whose feeds carry the topic. A post no account's feed carries is left out of the world's
 * posts.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const fillFeeds = (world: World) => {
  const byTopic = new Map<Topic, Array<PostCard>>()

  for (const [topicIndex, topic] of TOPICS.entries()) {
    const authors = peopleOn(topic)
    const written = WRITTEN[topic]
    const seenBy = world.accounts.flatMap((record) =>
      feedTopics(record.cast.topic).includes(topic) ? [record.account.id] : []
    )

    const cards = written.map((each, index) => {
      const author = personProfile(authors[index % authors.length]!, world.now)
      const id = xId(ID_BASE + topicIndex * 1_000 + index) as XPostId
      const hue = (topicIndex * 120 + index * 23) % 360
      const at = world.now - ageOf(index, written.length)

      const card = makePost({
        id,
        author,
        text: each.text,
        at,
        counts: countsOf(900 + ((index * 7_919 + topicIndex * 104_729) % 60_000)),
        ...(each.link === undefined ? {} : { card: cardOf(each.link, each.text.match(/https:\S+/)![0], hue) }),
        ...(each.video === undefined ? {} : { media: [videoOf(each.video, id, hue)] })
      })

      if (seenBy.length > 0) {
        world.posts.set(id, {
          card,
          seenAt: at + 20 * 60_000,
          seenBy,
          own: null,
          metrics: metricsOf(card.post, world.now),
          analytics: [],
          surface: index % 3 === 0 ? "following" : "forYou",
          onTopic: true
        })
      }

      return card
    })

    byTopic.set(topic, cards)
  }

  for (const record of world.accounts) {
    const cards = feedTopics(record.cast.topic).flatMap((topic) => byTopic.get(topic) ?? [])
      .toSorted((a, b) => b.post.createdAt.epochMilliseconds - a.post.createdAt.epochMilliseconds)

    const earlier = world.feeds.get(record.account.id) ?? []
    world.feeds.set(record.account.id, [...earlier, ...cards.map((card) => card.post.id)])
  }
}
