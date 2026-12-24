import { assert, describe, it } from "@effect/vitest"
import { AccountId } from "@envoyos/tide-domain/Ids"
import { heldBack, pauseFor, sendableAt } from "@envoyos/tide-domain/notifications/Notification"
import { DEFAULT_NOTIFICATIONS, type NotificationSettings } from "@envoyos/tide-domain/settings/Settings"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"

describe("sendableAt", () => {
  const overnight = { from: "23:00", to: "08:00" }

  it.each([
    [
      "no quiet hours: now",
      { timeZone: "UTC", quietHours: null, pausedUntil: null },
      "2026-12-09T03:00:00Z",
      "2026-12-09T03:00:00.000Z"
    ],
    [
      "outside quiet hours: now",
      { timeZone: "UTC", quietHours: overnight, pausedUntil: null },
      "2026-12-09T12:00:00Z",
      "2026-12-09T12:00:00.000Z"
    ],
    [
      "overnight quiet hours, before midnight: their end the next morning",
      { timeZone: "Asia/Kolkata", quietHours: overnight, pausedUntil: null },
      "2026-12-09T18:00:00Z",
      "2026-12-10T02:30:00.000Z"
    ],
    [
      "overnight quiet hours, after midnight: their end that morning",
      { timeZone: "Asia/Kolkata", quietHours: overnight, pausedUntil: null },
      "2026-12-09T20:00:00Z",
      "2026-12-10T02:30:00.000Z"
    ],
    [
      "paused: the pause's end",
      { timeZone: "UTC", quietHours: null, pausedUntil: DateTime.makeUnsafe("2026-12-09T10:00:00Z") },
      "2026-12-09T09:00:00Z",
      "2026-12-09T10:00:00.000Z"
    ],
    [
      "a pause that has ended: now",
      { timeZone: "UTC", quietHours: null, pausedUntil: DateTime.makeUnsafe("2026-12-09T08:00:00Z") },
      "2026-12-09T09:00:00Z",
      "2026-12-09T09:00:00.000Z"
    ],
    [
      "a pause that ends inside quiet hours: the end of quiet hours",
      { timeZone: "UTC", quietHours: overnight, pausedUntil: DateTime.makeUnsafe("2026-12-10T01:00:00Z") },
      "2026-12-09T20:00:00Z",
      "2026-12-10T08:00:00.000Z"
    ],
    [
      "quiet hours on the day clocks go forward in New York: 08:00 is on summer time",
      { timeZone: "America/New_York", quietHours: overnight, pausedUntil: null },
      "2026-03-08T05:30:00Z",
      "2026-03-08T12:00:00.000Z"
    ]
  ])("%s", (_, clock, instant, expected) => {
    assert.strictEqual(DateTime.formatIso(sendableAt(clock, DateTime.makeUnsafe(instant))), expected)
  })
})

describe("heldBack", () => {
  const ONE = AccountId.make("account_01j9zk3m5q7r9t2v4x6y8b0d1f")
  const TWO = AccountId.make("account_01j9zk3m5q7r9t2v4x6y8b0d1g")
  const replyWindow = { kind: "replyWindow", accountId: null } as const
  const brief = { kind: "brief", accountId: null } as const
  const milestone = { kind: "milestone", accountId: null } as const
  const replyWindowOff = { alerts: { ...DEFAULT_NOTIFICATIONS.alerts, replyWindow: false } }
  const today = (total: number, byKind = {}) => ({ total, byKind })

  it.each<
    [string, Partial<NotificationSettings>, Parameters<typeof heldBack>[1], ReturnType<typeof today>, string | null]
  >([
    [
      "a scheduled reminder bypasses the daily cap",
      { dailyCap: 1, ...replyWindowOff },
      { kind: "reminder", accountId: null },
      today(50),
      null
    ],
    ["an alert switched off: off", replyWindowOff, replyWindow, today(0), "off"],
    [
      "an alert about a muted account: muted",
      { mutedAccounts: [ONE] },
      { kind: "replyWindow", accountId: ONE },
      today(0),
      "muted"
    ],
    [
      "an alert about another account than the muted one: sent",
      { mutedAccounts: [ONE] },
      { kind: "replyWindow", accountId: TWO },
      today(0),
      null
    ],
    ["the daily cap reached: dailyCap", { dailyCap: 3 }, brief, today(3), "dailyCap"],
    ["one under the daily cap: sent", { dailyCap: 3 }, brief, today(2), null],
    ["three milestones today: kindCap", {}, milestone, today(3, { milestone: 3 }), "kindCap"],
    ["two milestones today: sent", {}, milestone, today(2, { milestone: 2 }), null],
    ["a kind with no cap of its own is held by the daily cap alone", {}, brief, today(10, { brief: 10 }), null],
    ["nothing in the way: sent", {}, replyWindow, today(0), null]
  ])("%s", (_name, settings, notification, sent, expected) => {
    assert.strictEqual(heldBack({ ...DEFAULT_NOTIFICATIONS, ...settings }, notification, sent), expected)
  })
})

describe("pauseFor", () => {
  it.each([
    ["nothing: an hour", "", Duration.hours(1)],
    ["30m", "30m", Duration.minutes(30)],
    ["2h", "2h", Duration.hours(2)],
    ["1d", "1d", Duration.days(1)],
    ["words and spaces", " 3 Hours ", Duration.hours(3)],
    ["30 days, the longest", "30d", Duration.days(30)],
    ["off", "off", "off"],
    ["resume", "resume", "off"],
    ["31 days: too long", "31d", null],
    ["0 hours: nothing to pause", "0h", null],
    ["not a duration", "soon", null]
  ])("%s", (_, text, expected) => {
    assert.deepStrictEqual(pauseFor(text), expected)
  })
})
