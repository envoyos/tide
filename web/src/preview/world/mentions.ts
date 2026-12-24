/**
 * What the world's people said to each Heavy account and what X notified it of: replies and quotes of its own posts,
 * mentions over the last six weeks, and the likes, reposts and follows in its notifications. Made from the same people
 * and posts as the rest of the world, seeded per account, so the People lists, a person's history and the waiting list
 * agree on every load.
 * @stability unstable
 * @since 0.0.1
 */
import type { XPostId } from "@envoyos/tide-domain/Ids"
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import { Mention, Notification } from "@envoyos/tide-domain/mentions/Mention"
import * as DateTime from "effect/DateTime"

import { xId } from "./ids.ts"
import { accountProfile, PEOPLE, peopleOn, personProfile } from "./people.ts"
import { countsOf, makePost, metricsOf } from "./posts.ts"
import { followsOf } from "./relations.ts"
import { rolesOf } from "./roles.ts"
import { between, seeded } from "./seeded.ts"
import type { AccountRecord, World } from "./World.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const REPLIES = [
  "This matches what we saw. The default mattered more than the feature.",
  "Saving this. How long did the first version take?",
  "Same here, and the support load dropped too.",
  "Did you measure it before and after? Curious about the numbers.",
  "Strong agree. The example beats the blank page every time.",
  "We tried this last year and went back. Would love to hear what made it stick for you.",
  "Love this. Writing it on the whiteboard.",
  "The second sentence is the whole lesson.",
  "Bookmarking this for our next planning week.",
  "How did your team take the change?",
  "This is the post I needed on a Monday.",
  "Wish I'd read this before our last release.",
  "Fair point. We learned the same thing the slow way.",
  "Would you do it the same way again?",
  "Sharing this with the rest of the team.",
  "The detail about the first screen is spot on.",
  "Same lesson here, two years later than you.",
  "Short, specific and useful. More of this please."
]

const MENTIONS = [
  "Three people I learn from every week: @{handle}, and two who don't post enough.",
  "Asked @{handle} for feedback on our pricing page and got a better headline in five minutes.",
  "@{handle} what did you end up using for the onboarding emails?",
  "Following @{handle}'s launch notes has saved me a month of mistakes.",
  "@{handle} is this the thread you mentioned on Tuesday?",
  "Shoutout to @{handle} for the honest write-up on what didn't work.",
  "Borrowed the changelog format from @{handle}. Readers actually scroll it now.",
  "@{handle} do you still run your launches on Tuesdays?",
  "The best thread on pricing I read this month came from @{handle}.",
  "Took @{handle}'s advice and cut the signup form to two fields.",
  "@{handle} any chance you'd share the template?",
  "Sitting in on @{handle}'s office hours next week. Bringing questions."
]

const QUOTES = [
  "This is the most useful thing I've read today.",
  "Exactly the point I tried to make in my talk, said in one line."
]

/**
 * What the account was told by its people: mentions newest first, its notifications newest first.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Heard {
  readonly mentions: Array<Mention>
  readonly notifications: ReadonlyArray<Notification>
}

/**
 * The people the account hears from, by person index: its topic's people, then the launch talk it also follows; not
 * the roles that speak up on their own terms.
 */
const voicesOf = (record: AccountRecord): ReadonlyArray<number> => {
  const roles = rolesOf(record.cast)

  return [...new Set([...peopleOn(record.cast.topic), ...peopleOn("launch")])].filter((index) =>
    index !== roles.reader && index !== roles.cold && index !== roles.unanswered
  )
}

/**
 * Makes up the account's mentions and notifications, and keeps each mention's post in the world as captured from its
 * notifications. The person it is close to and the one it never answers both speak up lately; the cold one only five
 * weeks ago. Answered mentions are those the account's log replies to (`browsing.ts`).
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const hearFrom = (world: World, record: AccountRecord, own: ReadonlyArray<PostCard>): Heard => {
  const random = seeded(7_000 + record.cast.n)
  const roles = rolesOf(record.cast)
  const voices = voicesOf(record)
  const self = accountProfile(record.cast, world.now)
  const mentions: Array<Mention> = []
  let made = 0

  const say = (person: number, kind: Mention["kind"], at: number, text: string, target?: PostCard) => {
    const id = xId(40_000 + record.cast.n * 1_000 + made++) as XPostId
    const card = makePost({
      id,
      author: personProfile(person, world.now),
      text,
      at,
      counts: countsOf(between(random, 40, 900)),
      ...(kind === "replied" && target !== undefined ?
        { replyTo: { postId: target.post.id, userId: self.id, handle: self.handle } } :
        {}),
      ...(kind === "quoted" && target !== undefined ? { quoted: target } : {})
    })

    world.posts.set(id, {
      card,
      seenAt: at + 3 * MINUTE,
      seenBy: [record.account.id],
      own: null,
      metrics: metricsOf(card.post, world.now),
      analytics: [],
      surface: "notifications",
      onTopic: true
    })

    const unanswered = person === roles.unanswered || random() < 0.35
    mentions.push(new Mention({ card, kind, at: DateTime.makeUnsafe(at), answered: !unanswered }))
  }

  // Replies under each own post in the hours after it, the inner circle and the unanswered one among them.
  own.forEach((post, index) => {
    const posted = post.post.createdAt.epochMilliseconds
    // The one never answered replies to the two newest only: enough to wait, too little to count as close.
    const people = [roles.inner, ...(index < 2 ? [roles.unanswered] : []), voices[(index * 3 + 2) % voices.length]!]

    people.forEach((person, order) => {
      const at = posted + (12 + order * 23 + between(random, 0, 15)) * MINUTE
      // Up to nine replies an account, each account its own nine.
      const reply = REPLIES[((record.cast.n - 1) * 9 + index * 3 + order) % REPLIES.length]!
      if (at < world.now - 5 * MINUTE) say(person, "replied", at, reply, post)
    })
  })

  const quoted = own[0]
  if (quoted !== undefined) {
    const at = quoted.post.createdAt.epochMilliseconds + 50 * MINUTE
    if (at < world.now) say(voices[1 % voices.length]!, "quoted", at, QUOTES[record.cast.n % QUOTES.length]!, quoted)
  }

  // Mentions spread over six weeks; the cold one's are all over a month old. Each says something different.
  for (let index = 0; index < 9; index++) {
    const person = index % 3 === 0 ? roles.inner : voices[(index * 5 + record.cast.n) % voices.length]!
    const at = world.now - (index * 4.5 + 0.4) * DAY - between(random, 0, 300) * MINUTE
    say(person, "mentioned", at, MENTIONS[index % MENTIONS.length]!.replace("{handle}", self.handle))
  }

  for (let index = 0; index < 3; index++) {
    const at = world.now - (30 + index * 5) * DAY - between(random, 0, 600) * MINUTE
    say(roles.cold, "mentioned", at, MENTIONS[(9 + index) % MENTIONS.length]!.replace("{handle}", self.handle))
  }
  mentions.sort((a, b) => b.at.epochMilliseconds - a.at.epochMilliseconds)

  // Likes and reposts on each own post, a few people to a notification as X groups them, and the follows X reported.
  const notifications: Array<Notification> = []
  const notify = (kind: string, message: string, at: number, actors: ReadonlyArray<number>, post?: PostCard) =>
    notifications.push(
      new Notification({
        id: `${record.cast.n}-${kind}-${notifications.length}`,
        kind,
        message,
        url: post === undefined ? null : `https://x.com/${self.handle}/status/${post.post.id}`,
        at: DateTime.makeUnsafe(at),
        actors: actors.map((index) => personProfile(index, world.now)),
        posts: post === undefined ? [] : [post]
      })
    )

  own.forEach((post, index) => {
    const posted = post.post.createdAt.epochMilliseconds
    for (let round = 0; round < 4; round++) {
      const at = posted + (8 + round * 21 + between(random, 0, 9)) * MINUTE
      if (at >= world.now) break

      const actors = [voices[(index + round * 2) % voices.length]!, voices[(index + round * 2 + 1) % voices.length]!]
        .slice(0, round % 2 === 0 ? 2 : 1)
      const kind = round === 3 ? "repost" : "like"
      const names = actors.map((each) => PEOPLE[each]!.name).join(" and ")

      notify(kind, `${names} ${kind === "repost" ? "reposted" : "liked"} your post`, at, actors, post)
    }
  })

  PEOPLE.forEach((person, index) => {
    const { followedAt } = followsOf(world.now, index, record.cast)
    if (followedAt === null || index === roles.cold || world.now - followedAt > 6 * 7 * DAY) return

    notify("follow", `${person.name} followed you`, followedAt, [index])
  })

  notifications.sort((a, b) => b.at.epochMilliseconds - a.at.epochMilliseconds)

  return { mentions, notifications }
}
