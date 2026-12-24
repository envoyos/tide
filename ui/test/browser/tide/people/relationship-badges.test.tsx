import { afterEach, assert, describe, it } from "@effect/vitest"
import { act, type ReactNode } from "react"

import type { AccountRef } from "../../../../src/tide/account-avatar.tsx"
import { AccountRelation } from "../../../../src/tide/people/account-relation.tsx"
import { RelationshipBadges } from "../../../../src/tide/people/relationship-badges.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const ACCOUNT = {
  id: "account_01jf8zq3m27ab8c4d5e6f7g8h1",
  handle: "maya",
  colour: "#1d9bf0",
  avatarUrl: null
} as AccountRef

const badgeOf = async (node: ReactNode) => {
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () => root.render(node))
  const badge = host.querySelector<HTMLElement>("[data-slot=badge]")
  // The test page loads no stylesheet, so the tone shows as the badge's background class.
  const background = [...(badge?.classList ?? [])].filter((name) => /^(dark:)?bg-/.test(name))
  return { text: badge?.textContent ?? null, background }
}

describe("follow ties", () => {
  it("read and colour a tie the same on the account panel and the badges", async () => {
    const tie = { follows: false, followedBy: true }

    const panel = await badgeOf(<AccountRelation relation={tie} account={ACCOUNT} now={new Date(2026, 11, 10)} />)
    const badges = await badgeOf(<RelationshipBadges standings={[{ account: ACCOUNT, ...tie }]} />)

    assert.strictEqual(panel.text, "Follows you")
    assert.include(badges.text, "Follows you")
    assert.deepStrictEqual(badges.background, panel.background)
  })
})
