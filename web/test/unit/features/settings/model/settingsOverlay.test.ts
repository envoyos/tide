import { assert, describe, it } from "@effect/vitest"
import { Settings } from "@envoyos/tide-domain/settings/Settings"
import { SAMPLE_SETTINGS } from "../../../../../src/features/settings/model/sampleSettings.ts"
import {
  emptyOverlay,
  overlaySettled,
  overlayStarted,
  shownSettings
} from "../../../../../src/features/settings/model/settingsOverlay.ts"

const SAVED = SAMPLE_SETTINGS
const WITHOUT_BRIEF = {
  ...SAVED.notifications,
  alerts: { ...SAVED.notifications.alerts, brief: false }
}

describe("shownSettings", () => {
  it("shows a change while it is in flight", () => {
    const overlay = overlayStarted(emptyOverlay, 1, { timeZone: "Asia/Tokyo" })
    assert.strictEqual(shownSettings(SAVED, overlay).timeZone, "Asia/Tokyo")
  })

  it("keeps showing an accepted change until the settings are read again", () => {
    const answer = new Settings({ ...SAVED, notifications: WITHOUT_BRIEF })
    const settled = overlaySettled(overlayStarted(emptyOverlay, 1, { notifications: WITHOUT_BRIEF }), 1, answer, SAVED)

    assert.strictEqual(shownSettings(SAVED, settled).notifications.alerts.brief, false)

    const reread = new Settings({ ...SAVED, notifications: WITHOUT_BRIEF })
    assert.strictEqual(shownSettings(reread, settled), reread)
  })

  it("a second change made before the first is read again builds on the first", () => {
    const first = overlayStarted(emptyOverlay, 1, { notifications: WITHOUT_BRIEF })
    const answer = new Settings({ ...SAVED, notifications: WITHOUT_BRIEF })
    const settled = overlaySettled(first, 1, answer, SAVED)
    const shown = shownSettings(SAVED, settled)
    const second = overlayStarted(settled, 2, {
      notifications: { ...shown.notifications, alerts: { ...shown.notifications.alerts, milestone: false } }
    })

    const alerts = shownSettings(SAVED, second).notifications.alerts
    assert.deepStrictEqual([alerts.brief, alerts.milestone], [false, false])
  })

  it("a refused change falls back to the server's settings, leaving others in flight", () => {
    const both = overlayStarted(overlayStarted(emptyOverlay, 1, { timeZone: "Asia/Tokyo" }), 2, {
      captureRetentionDays: 30
    })
    const refused = overlaySettled(both, 1, null, SAVED)
    const shown = shownSettings(SAVED, refused)

    assert.deepStrictEqual([shown.timeZone, shown.captureRetentionDays], [SAVED.timeZone, 30])
  })
})
