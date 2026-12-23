// The people a year of captures showed: their profiles and history, and how they stand towards the account.
import { XUserId } from "@envoyos/tide-domain/Ids"
import { XUser } from "@envoyos/tide-domain/x/XUser"
import { Effect } from "effect"
import {
  people,
  peopleSnapshots,
  relationshipChanges,
  relationshipHistory,
  relationships
} from "../../src/modules/people/tables.ts"
import { at, DAY, type Generator, type Insert, insert, type Owner, VOLUME } from "./Generator.ts"

/** The people seeded: the first `VOLUME.following` are followed, followers overlap them by 300. */
export interface Crowd {
  readonly ids: ReadonlyArray<XUserId>
  readonly handleOf: (n: number) => string
  /** Someone among the followers and those who engage most, by index. */
  readonly engager: () => XUserId
}

export const seedPeople = Effect.fnUntraced(function*(owner: Owner, gen: Generator) {
  const { userId, accountId, yearStart, end } = owner
  const ids = Array.from({ length: VOLUME.people }, (_, n) => XUserId.make("4" + String(n).padStart(17, "0")))
  const handleOf = (n: number) => `person_${n}`
  const firstSeen = ids.map(() => yearStart + Math.floor(gen.next() * VOLUME.days * DAY))

  yield* insert(
    people,
    ids.map((id, n) => {
      const profile = new XUser({
        id,
        handle: handleOf(n),
        name: `Person ${n}`,
        bio: gen.words(gen.int(4, 16)),
        location: null,
        website: null,
        avatarUrl: `https://pbs.twimg.com/profile_images/${n}/a_normal.jpg`,
        bannerUrl: null,
        verified: gen.chance(0.1),
        verifiedType: null,
        protected: false,
        joinedAt: at(yearStart - gen.int(1, 3000) * DAY),
        followers: Math.floor(10 ** (1 + gen.next() * 4)),
        following: gen.int(50, 3000),
        posts: gen.int(10, 50_000),
        likes: gen.int(0, 100_000),
        pinnedPostIds: []
      })
      return {
        userId,
        xUserId: id,
        handle: profile.handle,
        profile,
        firstSeenAt: at(firstSeen[n]!),
        updatedAt: at(end)
      }
    })
  )
  yield* insert(
    peopleSnapshots,
    ids.flatMap((id, n) =>
      [firstSeen[n]!, end].map((ms, k) => ({
        userId,
        xUserId: id,
        capturedAt: at(ms),
        handle: handleOf(n),
        name: `Person ${n}`,
        bio: null,
        followers: 100 + n + k * 10,
        following: 200,
        posts: 1000 + k
      }))
    )
  )

  // Followed: the first `following`; followers: an overlapping range; 400 more followed and left during the year.
  const followersFrom = VOLUME.following - 300
  const followed = (n: number) => n < VOLUME.following
  const follower = (n: number) => n >= followersFrom && n < followersFrom + VOLUME.followers
  const lost = (n: number) => n >= followersFrom + VOLUME.followers && n < followersFrom + VOLUME.followers + 400
  const related = ids.flatMap((id, n) => followed(n) || follower(n) || lost(n) ? [{ id, n }] : [])
  yield* insert(
    relationships,
    related.map(({ id, n }) => ({
      userId,
      accountId,
      xUserId: id,
      following: followed(n),
      followedBy: follower(n),
      updatedAt: at(end)
    }))
  )
  const changes: Array<Insert<typeof relationshipChanges>> = []
  const history: Array<Insert<typeof relationshipHistory>> = []
  for (const { id, n } of related) {
    const since = firstSeen[n]!
    history.push({ userId, accountId, xUserId: id, at: at(since), following: followed(n), followedBy: follower(n) })
    if (follower(n) && gen.chance(0.4)) {
      changes.push({ userId, accountId, xUserId: id, change: "followedBy", at: at(since) })
    }
    if (followed(n) && gen.chance(0.25)) {
      changes.push({ userId, accountId, xUserId: id, change: "followed", at: at(since) })
    }
    const gone = since + gen.int(1, 60) * DAY
    if (lost(n) && gone < end) {
      changes.push({ userId, accountId, xUserId: id, change: "unfollowedBy", at: at(gone) })
      history.push({ userId, accountId, xUserId: id, at: at(gone), following: false, followedBy: false })
    }
  }
  yield* insert(relationshipHistory, history)
  yield* insert(relationshipChanges, changes)

  return {
    ids,
    handleOf,
    engager: () => ids[gen.int(followersFrom, VOLUME.following + 3000)]!
  } satisfies Crowd
})
