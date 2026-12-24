/**
 * Account health as the preview makes it up: Heavy gets 28 days for each account, steady but for the first account,
 * whose reach dropped today, with an explanation. New person has none.
 * @stability unstable
 * @since 0.0.1
 */
import type { HealthFlag } from "@envoyos/tide-domain/health/Health"
import { HealthDay } from "@envoyos/tide-domain/health/Health"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { dayOf } from "@envoyos/tide-domain/time/LocalClock"
import * as DateTime from "effect/DateTime"

import type { World } from "./World.ts"

const DAY = 86_400_000

/** `days` of health for the `n`th account, newest first; `dropToday` makes today's reach fall to 54% of its usual. */
const daysOf = (world: World, account: AccountId, n: number, dropToday: boolean): Array<HealthDay> => {
  const usual = 900 + n * 350

  return Array.from({ length: 28 }, (_, ago) => {
    const wiggle = Math.sin(ago * 0.9 + n) * 0.12
    const reach = Math.round(usual * (dropToday && ago < 3 ? 0.54 + ago * 0.12 : 1 + wiggle))
    const flags: Array<HealthFlag> = dropToday && ago === 0 ? [{ code: "reachDrop", value: 0.54, threshold: 0.6 }] : []

    return new HealthDay({
      accountId: account,
      day: dayOf(world.now - ago * DAY, world.settings.timeZone),
      reachMedian7d: reach,
      reachMedian28d: usual,
      engagementRate7d: 0.031 + wiggle / 50,
      followersDelta7d: Math.round(40 + Math.sin(ago * 0.6 + n) * 25),
      posts7d: 9 + (ago % 3),
      replies7d: 22 + (ago % 5),
      unfollows7d: 3 + (ago % 2),
      unfollowsWeeklyAvg28d: 3.5,
      postsLast3d: 4,
      postsToday: ago === 0 ? 1 : 2,
      lastCaptureAt: DateTime.makeUnsafe(world.now - ago * DAY),
      flags,
      explanation: flags.length === 0 ?
        null :
        `Median reach fell to ${reach} this week, compared with ${usual} over 28 days. The last three posts went out after 23:00. Try one earlier and compare its first day.`
    })
  })
}

/**
 * Builds Heavy's health: 28 days for every account, newest first, the first account with today's reach drop.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const heavyHealth = (world: World): Map<AccountId, Array<HealthDay>> =>
  new Map(
    world.accounts.map((record, index) => [record.account.id, daysOf(world, record.account.id, index, index === 0)])
  )
