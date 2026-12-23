import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { PersonBadges } from "../../../../src/tide/overlay/person-badges.tsx"
import { PersonChip } from "../../../../src/tide/people/person-chip.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const MIRA = { handle: "mira_builds", name: "Mira Okafor", avatarUrl: null }

const badgesOf = async (chip: Parameters<typeof PersonChip>[0]) => {
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () => root.render(<PersonChip {...chip} />))
  return [...host.querySelectorAll("[data-slot=badge]")].map((badge) => badge.textContent)
}

describe("PersonChip", () => {
  it("shows the circle and the never-reply badge", async () => {
    const badges = await badgesOf({ person: MIRA, standing: { circle: "inner", reply: "never" } })

    assert.deepStrictEqual(badges, ["inner", "Never reply"])
  })

  it("shows nothing extra without a standing", async () => {
    const badges = await badgesOf({ person: MIRA, standing: null })

    assert.deepStrictEqual(badges, [])
  })

  it("says how long they have waited by the given clock, as the overlay does", async () => {
    const now = new Date("2026-12-11T12:00:00Z")
    const since = new Date("2026-12-11T07:00:00Z")

    const chip = await badgesOf({ person: MIRA, waiting: { since, now } })
    const host = document.createElement("div")
    const root = mount(host)
    await act(async () => root.render(<PersonBadges circle={null} reply={null} waitingSince={since} now={now} />))

    assert.deepStrictEqual(chip, ["Waiting 5h"])
    assert.strictEqual(host.querySelector("[data-slot=badge]")?.textContent, "Waiting 5h")
  })
})
