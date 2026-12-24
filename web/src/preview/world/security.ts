/**
 * The made-up security side of the world: paired devices, the security log, storage use and capture health.
 * @stability unstable
 * @since 0.0.1
 */
import { AuditEvent } from "@envoyos/tide-domain/audit/AuditEvent"
import { CaptureHealth, type OperationHealth } from "@envoyos/tide-domain/capture/CaptureHealth"
import { Device } from "@envoyos/tide-domain/devices/Device"
import type { AuditEventId, DeviceId, UserId } from "@envoyos/tide-domain/Ids"
import { StorageUsage } from "@envoyos/tide-domain/media/StoredMedia"
import * as DateTime from "effect/DateTime"

import type { Cast } from "./cast.ts"
import { previewId } from "./ids.ts"
import type { World } from "./World.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const MB = 1024 * 1024

const at = (now: number, ago: number) => DateTime.makeUnsafe(now - ago)

/**
 * Builds the devices of those who've been around: the extension paired in this browser, and an API client. New person
 * has none.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const devicesOf = (cast: Cast, userId: UserId, now: number): Array<Device> => {
  if (cast.scenario === "newPerson") return []

  const device = (n: number, name: string, scopes: Device["scopes"], made: number, used: number) =>
    new Device({
      id: previewId("device", n) as DeviceId,
      userId,
      name,
      scopes,
      createdAt: at(now, made),
      lastUsedAt: at(now, used),
      revokedAt: null
    })

  return [
    device(2, "Chrome on macOS", ["ingest", "read", "ask"], 60 * DAY, 2 * MINUTE),
    // The agent the made-up suggestions came from (`AGENT_DEVICE`).
    device(1, "Local API client", ["read", "write"], 30 * DAY, 5 * HOUR)
  ]
}

/**
 * Builds the security log, newest first: devices and X accounts over the person's time on tide. New person's is empty.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const securityLogOf = (cast: Cast, now: number): ReadonlyArray<AuditEvent> => {
  const entries: ReadonlyArray<readonly [AuditEvent["kind"], string, string, number]> = cast.scenario === "newPerson" ?
    [] :
    [
      ["deviceCreated", "Added the device Local API client", "Chrome on macOS", 30 * DAY],
      ["accountVerified", `Verified @${cast.accounts[0]?.handle ?? "mayabuilds"}`, "the extension", 60 * DAY],
      ["deviceCreated", "Paired the device Chrome on macOS (ingest, read, ask)", "Chrome on macOS", 60 * DAY]
    ]

  return entries.map(([kind, summary, from, ago], index) =>
    new AuditEvent({ id: previewId("audit", index + 1) as AuditEventId, kind, summary, from, at: at(now, ago) })
  )
}

/**
 * Works out what the person keeps in storage: their draft images and copies of their own posts' images. `full` reports
 * the whole 1,024 MB quota used.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const storageOf = (world: World, full = false): StorageUsage => {
  const drafts = { count: world.media.size, bytes: world.media.size * Math.round(0.42 * MB) }
  const ownImages = [...world.posts.values()]
    .filter((record) => record.own !== null)
    .reduce((sum, record) => sum + record.card.post.media.length, 0)
  const posts = { count: ownImages, bytes: ownImages * Math.round(1.6 * MB) }

  return new StorageUsage({
    usedBytes: full ? 1024 * MB : drafts.bytes + posts.bytes,
    limitBytes: 1024 * MB,
    drafts,
    posts
  })
}

const failing = (operation: string, responses: number, failures: number, firstFailure: string): OperationHealth => ({
  operation,
  responses,
  failures,
  firstFailure
})

/**
 * Works out how capture is going at `now` for each active account: fresh ones (captured within a day, as the panel's
 * "Last capture" sets them) busy and mostly clean, a stale one with a failing read; with that read as X changed it, and
 * a request tide doesn't know on the profile pages, when any account is stale.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const captureHealthOf = (world: World, now: number): CaptureHealth => {
  const isFresh = (record: World["accounts"][number]) =>
    record.lastCaptureAt !== null && now - record.lastCaptureAt < DAY
  const stale = world.accounts.find((record) =>
    record.account.archivedAt === null && record.lastCaptureAt !== null && !isFresh(record)
  )
  const at = stale?.lastCaptureAt ?? null

  return new CaptureHealth({
    accounts: world.accounts.filter((record) => record.account.archivedAt === null).map((record) => {
      const fresh = isFresh(record)

      return {
        accountId: record.account.id,
        lastCaptureAt: record.lastCaptureAt === null ? null : DateTime.makeUnsafe(record.lastCaptureAt),
        captures: record.lastCaptureAt === null ? 0 : fresh ? 38 + record.cast.n * 5 : 3,
        failing: record.lastCaptureAt === null ?
          [] :
          !fresh ?
          [failing("UserTweets", 12, 12, "data.user.result.timeline: expected an object, got null")] :
          record.cast.n === 2 ?
          [failing(
            "TweetDetail",
            140,
            3,
            "data.threaded_conversation_with_injections_v2.instructions[2]: unknown entry"
          )] :
          []
      }
    }),
    failed: 0,
    unattributed: 0,
    partial: at === null ? 0 : 3,
    drift: at === null ? [] : [{
      operation: "UserTweets",
      broken: true,
      failed: 12,
      total: 12,
      firstFailure: "data.user.result.timeline: expected an object, got null",
      since: DateTime.makeUnsafe(at - 2 * 3_600_000),
      streak: 3,
      lastAt: DateTime.makeUnsafe(at)
    }],
    unknown: at === null ? [] : [{
      operation: "UserPostsTimeline",
      count: 4,
      pageKinds: ["profile"],
      pagePaths: ["/" + stale!.account.handle],
      queryId: "a1b2c3",
      variableKeys: ["count", "userId"],
      firstSeenAt: DateTime.makeUnsafe(at - 2 * 3_600_000),
      lastSeenAt: DateTime.makeUnsafe(at)
    }]
  })
}
