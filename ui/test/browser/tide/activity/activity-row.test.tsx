import { afterEach, assert, describe, it } from "@effect/vitest"
import type { ActivityItem } from "@envoyos/tide-domain/activity/Activity"
import { BrowsingSession } from "@envoyos/tide-domain/activity/Activity"
import * as DateTime from "effect/DateTime"
import { act, type ReactNode } from "react"

import { FormatProvider } from "../../../../src/format-provider.tsx"
import { ActivityRow } from "../../../../src/tide/activity/activity-row.tsx"
import { SessionBlock } from "../../../../src/tide/activity/session-block.tsx"
import { SessionSummary } from "../../../../src/tide/activity/session-summary.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const AT = new Date("2026-12-11T23:30:00Z")

// An owner's zone whose clock differs from the browser's at AT, so a row that read the browser's clock would show.
const browserOffset = -AT.getTimezoneOffset()
const OWNER_ZONE = browserOffset === 14 * 60 ? "Etc/GMT+12" : "Pacific/Kiritimati"
const ownerClock = (at: Date) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: OWNER_ZONE })
    .format(at)

const LIKE: ActivityItem = {
  kind: "action",
  at: DateTime.fromDateUnsafe(AT),
  action: "like",
  post: null,
  person: null,
  text: null
}

const render = async (node: ReactNode) => {
  const host = document.createElement("div")
  const root = mount(host)
  // The owner's zone comes from the app's FormatProvider, as it does on every screen.
  await act(async () =>
    root.render(<FormatProvider settings={{ timeZone: OWNER_ZONE, hourCycle: "h23" }}>{node}</FormatProvider>)
  )
  return host
}

describe("ActivityRow", () => {
  it("shows when it happened on the owner's clock", async () => {
    const host = await render(
      <ul>
        <ActivityRow item={LIKE} />
      </ul>
    )

    assert.strictEqual(host.querySelector("time")?.textContent, ownerClock(AT))
  })

  it("opens what it is about through one link over the whole row", async () => {
    const host = await render(
      <ul>
        <ActivityRow item={LIKE} link={<a href="/library/1" />} />
      </ul>
    )

    const links = host.querySelectorAll("a")
    assert.strictEqual(links.length, 1)
    assert.strictEqual(links[0]?.dataset["slot"], "item-link")
    assert.strictEqual(links[0]?.getAttribute("href"), "/library/1")
    assert.strictEqual(links[0]?.getAttribute("aria-label"), "Open: Liked a post by someone")
  })
})

const END = new Date(AT.getTime() + 75 * 60_000)
const SESSION = new BrowsingSession({
  startedAt: DateTime.fromDateUnsafe(AT),
  endedAt: DateTime.fromDateUnsafe(END),
  pages: 3,
  read: 4,
  engaged: 1,
  style: "reading",
  engagedShare: null
})

describe("SessionBlock", () => {
  it("heads the session with its start and end on the owner's clock", async () => {
    const host = await render(<SessionBlock session={SESSION}>{null}</SessionBlock>)

    assert.strictEqual(host.querySelector("h3")?.textContent, `${ownerClock(AT)} to ${ownerClock(END)}, 1 h 15 min`)
  })
})

describe("SessionSummary", () => {
  it("says how long the session lasted as its block does", async () => {
    const host = await render(<SessionSummary session={SESSION} />)

    assert.strictEqual(host.querySelector("p")?.textContent, `${ownerClock(AT)} to ${ownerClock(END)}, 1 h 15 min`)
  })
})
