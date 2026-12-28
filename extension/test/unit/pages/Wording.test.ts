import { assert, describe, it } from "@effect/vitest"
import { driftOf, retryWords, stateOf, whenOf } from "../../../src/pages/Wording.ts"

describe("whenOf", () => {
  const now = Date.UTC(2026, 11, 9, 12)

  it.each([
    [now - 10_000, "just now"],
    [now - 2 * 60_000, "2 minutes ago"],
    [now + 5 * 60_000, "in 5 minutes"],
    [now - 3 * 3_600_000, "3 hours ago"],
    [now - 26 * 3_600_000, "1 day ago"]
  ])("%i: %s", (at, expected) => {
    assert.strictEqual(whenOf(at, now), expected)
  })
})

describe("retryWords", () => {
  const now = Date.UTC(2026, 11, 9, 12)

  it.each([
    [now + 14 * 60_000, "Trying again in 14 minutes."],
    [now + 20_000, "Trying again now."],
    [null, "Trying again now."]
  ])("%s: %s", (retryAt, expected) => {
    assert.strictEqual(retryWords(retryAt, now), expected)
  })
})

describe("stateOf", () => {
  const now = Date.UTC(2026, 11, 9, 12)
  const live = { paused: false, offline: false, connection: "connected", lastError: null, retryAt: null } as const

  it.each(
    [
      ["connected", live, true, "live", "Live", null, null],
      [
        "paused while offline: paused",
        { ...live, paused: true, offline: true },
        true,
        "paused",
        "Paused",
        "Nothing is captured while paused.",
        null
      ],
      [
        "offline by choice with tide unreachable: offline",
        { ...live, offline: true, connection: "unreachable" },
        true,
        "info",
        "Offline",
        "Nothing is sent. Captures stay here.",
        null
      ],
      [
        "unreachable: when it tries again, and a button to try now",
        { ...live, connection: "unreachable", retryAt: now + 14 * 60_000 },
        true,
        "paused",
        "Can't reach tide",
        "Captures stay here. Trying again in 14 minutes.",
        "upload"
      ],
      [
        "unreachable without a network: nothing to do",
        { ...live, connection: "unreachable" },
        false,
        "paused",
        "No internet",
        "Captures stay here and upload once you're back online.",
        null
      ],
      [
        "refused: the reason, and a button to connect",
        {
          ...live,
          connection: "rejected",
          lastError: { at: now, message: "This browser may not upload captures. Connect it again." }
        },
        true,
        "danger",
        "Connect again",
        "This browser may not upload captures. Connect it again.",
        "connect"
      ],
      [
        "not connected: how to connect",
        { ...live, connection: "none" },
        true,
        "neutral",
        "Not connected",
        "In tide, open Settings, Extension and press Connect.",
        "connect"
      ]
    ] as const
  )("%s", (_name, status, online, tone, label, detail, next) => {
    assert.deepStrictEqual(stateOf(status, now, online), { tone, label, detail, next })
  })
})

describe("driftOf", () => {
  it("nothing failed and nothing unknown: no warning", () => {
    assert.strictEqual(driftOf({ failures: 0, unknown: 0 }), null)
  })

  it("unrecognized names alone do not indicate a failed capture", () => {
    assert.strictEqual(driftOf({ failures: 0, unknown: 10 }), null)
  })

  it("counts only unread items", () => {
    assert.strictEqual(
      driftOf({ failures: 3, unknown: 2 }),
      "tide couldn't read 3 items today. See Settings, Extension for details."
    )
  })
})
