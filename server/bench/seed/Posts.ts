// Each day's posts: what the feeds served, the account's own posts and replies, the replies, mentions and quotes it got,
// their counts over time, and the engagement and notifications they brought.
import { type XPostId, XPostId as XPostIdSchema, type XUserId } from "@envoyos/tide-domain/Ids"
import { XPost } from "@envoyos/tide-domain/x/XPost"
import { Effect } from "effect"
import { interactions, xNotifications } from "../../src/modules/engagement/tables.ts"
import { postMetrics, posts } from "../../src/modules/posts/tables.ts"
import { VIEWER } from "../../test/fixtures/Captures.ts"
import { at, type Generator, HOUR, type Insert, insert, type Owner, type SeedDay, VOLUME } from "./Generator.ts"
import type { Crowd } from "./People.ts"

/** A day's posts, for the parts of the seed that point at them. */
export interface DayPosts {
  /** What others posted that the feeds served. */
  readonly served: ReadonlyArray<XPost>
  /** The account's posts and replies, its originals first. */
  readonly own: ReadonlyArray<XPost>
  /** Others' replies to the account's posts. */
  readonly toOwn: ReadonlyArray<XPost>
}

export const posting = (owner: Owner, gen: Generator, crowd: Crowd) => {
  const { userId, accountId, me, end } = owner
  // 19-digit ids, apart from the fixtures' X ids.
  let number = 0
  const newId = () => XPostIdSchema.make("1" + String(number++).padStart(18, "0"))
  // The account's recent originals: what replies, quotes and likes land on.
  let originals: ReadonlyArray<XPost> = []
  // Once per person, kind and post, as the parser keeps them.
  const engaged = new Set<string>()

  const counts = (scale: number) => ({
    views: Math.floor(scale * (50 + gen.next() * 5000)),
    likes: Math.floor(scale * gen.next() * 80),
    replies: Math.floor(scale * gen.next() * 10),
    reposts: Math.floor(scale * gen.next() * 8),
    quotes: Math.floor(scale * gen.next() * 2),
    bookmarks: Math.floor(scale * gen.next() * 6)
  })
  const xPost = (authorId: XUserId, ms: number, extra: Partial<XPost> = {}) => {
    const id = newId()
    const text = extra.text ?? gen.words(gen.int(8, 40))
    return new XPost({
      id,
      authorId,
      text,
      displayRange: [0, text.length],
      entities: { urls: [], mentions: [], hashtags: [], cashtags: [] },
      lang: "en",
      createdAt: at(ms),
      conversationId: id,
      replyTo: null,
      quoteOf: null,
      repostOf: null,
      isLong: false,
      media: gen.chance(0.2)
        ? [{
          kind: "photo",
          mediaKey: `3_${id}`,
          url: `https://pbs.twimg.com/media/${id}.jpg`,
          width: 1200,
          height: 675,
          altText: null
        }]
        : [],
      card: null,
      poll: null,
      article: null,
      counts: counts(1),
      editIds: [],
      communityNote: null,
      sensitive: false,
      ...extra
    })
  }
  const after = (post: XPost, minutes: number) => Math.min(end, post.createdAt.epochMilliseconds + minutes * 60_000)

  return Effect.fnUntraced(function*(day: SeedDay) {
    const served = Array.from({ length: VOLUME.postsPerDay }, () => {
      const author = gen.chance(0.8) ? gen.int(0, VOLUME.following - 1) : gen.int(0, VOLUME.people - 1)
      return xPost(crowd.ids[author]!, gen.within(day))
    })
    const own = Array.from(
      { length: VOLUME.ownPostsPerDay },
      () => xPost(me, gen.within(day), { counts: counts(4) })
    )
    originals = [...originals.slice(-40), ...own]
    const toOwn = Array.from({ length: VOLUME.repliesToOwnPerDay }, () => {
      const target = gen.pick(originals)
      return xPost(crowd.engager(), after(target, gen.int(1, 600)), {
        conversationId: target.id,
        replyTo: { postId: target.id, userId: me, handle: VIEWER.handle }
      })
    })
    const mentions = Array.from(
      { length: VOLUME.mentionsPerDay },
      () =>
        xPost(crowd.ids[gen.int(0, VOLUME.people - 1)]!, gen.within(day), {
          text: `@${VIEWER.handle} ${gen.words(12)}`,
          entities: {
            urls: [],
            mentions: [{ handle: VIEWER.handle, xUserId: me, indices: [0, VIEWER.handle.length + 1] }],
            hashtags: [],
            cashtags: []
          }
        })
    )
    const quotes = Array.from(
      { length: VOLUME.quotesOfOwnPerDay },
      () => xPost(crowd.ids[gen.int(0, VOLUME.people - 1)]!, gen.within(day), { quoteOf: gen.pick(originals).id })
    )
    // The account answers most replies to it, and replies to a few timeline posts.
    for (let n = 0; n < VOLUME.ownRepliesPerDay; n++) {
      const target = n < 7 ? toOwn[n]! : gen.pick(served)
      own.push(xPost(me, after(target, gen.int(1, 120)), {
        conversationId: target.conversationId,
        replyTo: { postId: target.id, userId: target.authorId, handle: null },
        counts: counts(0.3)
      }))
    }

    const others = [...served, ...toOwn, ...mentions, ...quotes]
    yield* insert(
      posts,
      [...others, ...own].map((post) => ({
        userId,
        xPostId: post.id,
        authorXUserId: post.authorId,
        post,
        text: post.text,
        createdAt: post.createdAt,
        firstSeenAt: at(after(post, 60)),
        lastSeenAt: at(after(post, 60))
      }))
    )
    // Others' counts once, when seen; the account's own as they grow over two days.
    const metric = (post: XPost, ms: number, scale: number): Insert<typeof postMetrics> => ({
      userId,
      xPostId: post.id,
      capturedAt: at(ms),
      ...counts(scale)
    })
    yield* insert(postMetrics, [
      ...others.map((post) => metric(post, after(post, 60), 1)),
      ...own.flatMap((post) =>
        [1, 3, 6, 12, 24, 48].flatMap((hours) => {
          const ms = post.createdAt.epochMilliseconds + hours * HOUR
          return ms < end ? [metric(post, ms, hours / 12)] : []
        })
      )
    ])

    const engagement: Array<Insert<typeof interactions>> = []
    const engage = (xUserId: XUserId, kind: string, xPostId: XPostId, ms: number) => {
      const key = `${xUserId}:${kind}:${xPostId}`
      if (engaged.has(key)) return
      engaged.add(key)
      engagement.push({ userId, accountId, xUserId, kind, xPostId, at: at(ms) })
    }
    for (const post of toOwn) engage(post.authorId, "replied", post.replyTo!.postId, post.createdAt.epochMilliseconds)
    for (const post of mentions) engage(post.authorId, "mentioned", post.id, post.createdAt.epochMilliseconds)
    for (const post of quotes) engage(post.authorId, "quoted", post.quoteOf!, post.createdAt.epochMilliseconds)
    for (let n = 0; n < VOLUME.likesReceivedPerDay; n++) {
      engage(crowd.engager(), gen.chance(0.1) ? "reposted" : "liked", gen.pick(originals).id, gen.within(day))
    }
    yield* insert(interactions, engagement)
    yield* insert(
      xNotifications,
      Array.from({ length: VOLUME.notificationsPerDay }, (_, n) => {
        const like = n % 5 !== 0
        return {
          userId,
          accountId,
          xNotificationId: `${day.index}-${n}`,
          kind: like ? "like" : "follow",
          icon: like ? "heart_icon" : "person_icon",
          message: like ? "Person liked your post" : "Person followed you",
          url: null,
          at: at(gen.within(day)),
          actorIds: [crowd.engager()],
          postIds: like ? [gen.pick(originals).id] : [],
          seenAt: at(end)
        }
      })
    )

    return { served, own, toOwn } satisfies DayPosts
  })
}
