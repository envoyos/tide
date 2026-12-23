// Each day's captures and what they held: the batches, the posts the feeds served and those read, the browsing, and
// what the account did on X.
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { PARSER_VERSION } from "@envoyos/tide-x/ParserVersion"
import { Effect } from "effect"
import { actions, browsingSessions, clicks, searches, videoWatches, views } from "../../src/modules/activity/tables.ts"
import { captureOperations, captures, unknownOperations } from "../../src/modules/capture/tables.ts"
import { postStates, sightings } from "../../src/modules/posts/tables.ts"
import { captureIdAt } from "../../test/fixtures/Captures.ts"
import {
  at,
  DAY,
  DEVICE,
  type Generator,
  HOUR,
  type Insert,
  insert,
  type Owner,
  type SeedDay,
  VOLUME
} from "./Generator.ts"
import type { Crowd } from "./People.ts"
import type { DayPosts } from "./Posts.ts"

const BATCH = 30_000

/** Writes `day`'s captures and activity, and returns when its last capture arrived. */
export const seedBrowsing = Effect.fnUntraced(
  function*(owner: Owner, gen: Generator, crowd: Crowd, day: SeedDay, { served, own }: DayPosts) {
    const { userId, accountId } = owner
    // An hour in the morning and an hour in the evening, a batch every 30 seconds.
    const half = VOLUME.capturesPerDay / 2
    const times = Array.from(
      { length: VOLUME.capturesPerDay },
      (_, n) => day.start + (n < half ? 7 * HOUR + n * BATCH : 19 * HOUR + (n - half) * BATCH)
    )
    const ids = times.map(captureIdAt)
    // Rows about a post carry its author, as the capture writers store them.
    const authorOf = new Map(served.map((post) => [post.id, post.authorId]))

    yield* insert(
      captures,
      ids.map((id, c) => ({
        userId,
        id,
        deviceId: DEVICE,
        batchId: `bench-${day.index}-${c}`,
        extension: "0.1.0",
        receivedAt: at(times[c]!),
        kept: 40,
        dropped: 2,
        refused: 0,
        bytes: gen.int(60_000, 400_000),
        storageKey: `users/${userId}/captures/${id}.json.gz`,
        status: "parsed" as const,
        parsedAt: at(times[c]! + 2000),
        parserVersion: PARSER_VERSION,
        attributed: true,
        accountIds: [accountId],
        capturedFrom: at(times[c]! - BATCH),
        capturedTo: at(times[c]!),
        dispatchedAt: at(times[c]!)
      }))
    )

    const sighted: Array<Insert<typeof sightings>> = []
    const seen: Array<Insert<typeof views>> = []
    const pieces: Array<Insert<typeof browsingSessions>> = []
    const operations: Array<Insert<typeof captureOperations>> = []
    const unknown: Array<Insert<typeof unknownOperations>> = []
    ids.forEach((captureId, c) => {
      const ms = times[c]!
      const shown = new Set<XPostId>()
      for (let n = 0; n < VOLUME.sightingsPerCapture; n++) shown.add(gen.pick(served).id)
      ;[...shown].forEach((xPostId, position) =>
        sighted.push({
          userId,
          accountId,
          captureId,
          record: Math.floor(position / 8),
          xPostId,
          authorXUserId: authorOf.get(xPostId)!,
          surface: gen.chance(0.7) ? "forYou" : gen.chance(0.7) ? "following" : "post",
          position,
          promoted: gen.chance(0.03),
          socialContext: null,
          servedAt: at(ms - 20_000)
        })
      )
      ;[...shown].slice(0, VOLUME.viewsPerCapture).forEach((xPostId, n) =>
        seen.push({
          userId,
          accountId,
          captureId,
          record: 10,
          xPostId,
          authorXUserId: authorOf.get(xPostId)!,
          dwellMs: gen.int(400, 20_000),
          pageUrl: "https://x.com/home",
          at: at(ms - 20_000 + n * 2000)
        })
      )
      pieces.push({
        userId,
        accountId,
        captureId,
        startedAt: at(ms - BATCH),
        endedAt: at(ms),
        pages: gen.int(1, 3),
        read: VOLUME.viewsPerCapture,
        engaged: gen.int(0, 2)
      })
      for (
        const [operation, responses, items] of [
          ["HomeTimeline", 2, 40],
          ["TweetDetail", 1, 15],
          ["seen", 1, 8]
        ] as const
      ) {
        operations.push({ userId, captureId, operation, responses, items, failures: 0, parserVersion: PARSER_VERSION })
      }
      if (c % 20 === 0) {
        unknown.push({
          userId,
          captureId,
          record: 99,
          operation: "SidebarTrends",
          method: "GET",
          status: 200,
          bytes: 4000,
          queryId: "q1",
          variableKeys: ["count"],
          pagePath: "/home",
          pageKind: "home",
          seenAt: at(ms)
        })
      }
    })
    yield* insert(captureOperations, operations)
    yield* insert(unknownOperations, unknown)
    yield* insert(sightings, sighted)
    yield* insert(views, seen)
    yield* insert(browsingSessions, pieces)

    // What the account did: its posts and replies, likes, bookmarks and follows, clicks, searches and videos, each in
    // a capture of its day.
    const captureOf = (ms: number) =>
      ids[Math.min(ids.length - 1, Math.max(0, Math.floor((ms - day.start) / DAY * ids.length)))]!
    let record = 1000
    const done: Array<Insert<typeof actions>> = own.map((post) => ({
      userId,
      accountId,
      captureId: captureOf(post.createdAt.epochMilliseconds),
      record: record++,
      kind: post.replyTo === null ? "post" : "reply",
      xPostId: post.replyTo?.postId ?? null,
      authorXUserId: post.replyTo?.userId ?? null,
      text: post.text,
      madePostId: post.id,
      at: post.createdAt
    }))
    const states: Array<Insert<typeof postStates>> = []
    const liked = new Set<XPostId>()
    for (let n = 0; n < VOLUME.likesGivenPerDay; n++) liked.add(gen.pick(served).id)
    for (const xPostId of liked) {
      const ms = gen.within(day)
      const bookmarked = gen.chance(0.07)
      for (const kind of bookmarked ? ["like", "bookmark"] : ["like"]) {
        done.push({
          userId,
          accountId,
          captureId: captureOf(ms),
          record: record++,
          kind,
          xPostId,
          authorXUserId: authorOf.get(xPostId)!,
          at: at(ms)
        })
      }
      states.push({ userId, accountId, xPostId, liked: true, bookmarked, reposted: false, updatedAt: at(ms) })
    }
    for (let n = 0; n < 3; n++) {
      const ms = gen.within(day)
      const xUserId = crowd.ids[gen.int(0, VOLUME.people - 1)]!
      done.push({ userId, accountId, captureId: captureOf(ms), record: record++, kind: "follow", xUserId, at: at(ms) })
    }
    yield* insert(actions, done)
    yield* insert(postStates, states)
    yield* insert(
      clicks,
      Array.from({ length: VOLUME.clicksPerDay }, (_, n) => {
        const ms = gen.within(day)
        const kind = n % 4 === 0 ? "externalLink" : n % 4 === 1 ? "openProfile" : "openPost"
        return {
          userId,
          accountId,
          captureId: captureOf(ms),
          record: record++,
          kind,
          xPostId: kind === "openProfile" ? null : gen.pick(served).id,
          handle: kind === "openProfile" ? crowd.handleOf(gen.int(0, VOLUME.people - 1)) : null,
          href: kind === "externalLink" ? `https://example.com/${n}` : null,
          label: null,
          at: at(ms)
        }
      })
    )
    yield* insert(
      searches,
      Array.from({ length: VOLUME.searchesPerDay }, () => {
        const ms = gen.within(day)
        return {
          userId,
          accountId,
          captureId: captureOf(ms),
          record: record++,
          query: gen.words(2),
          product: "Latest",
          at: at(ms)
        }
      })
    )
    const watched = new Set<XPostId>()
    for (let n = 0; n < VOLUME.videosPerDay; n++) watched.add(gen.pick(served).id)
    yield* insert(
      videoWatches,
      [...watched].map((xPostId) => {
        const ms = gen.within(day)
        return {
          userId,
          accountId,
          captureId: captureOf(ms),
          xPostId,
          plays: 1,
          furthestS: gen.int(1, 60),
          durationS: 60,
          ended: gen.chance(0.3),
          at: at(ms)
        }
      })
    )

    return times.at(-1)!
  }
)
