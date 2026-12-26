import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, beforeEach, describe, expect, it, vi } from "@effect/vitest"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { holdDate, NOW } from "@envoyos/tide-preview/testing/FixedTime"
import { FormatProvider } from "@envoyos/tide-ui/format-provider"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page } from "vitest/browser"

import { TimelineView } from "../../../src/features/activity/components/TimelineView.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"
import { answered, serve } from "../server.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => holdDate())
afterEach(async () => {
  await unmountAll()
  vi.useRealTimers()
})

const TIMELINE = "/tide/activity/timeline*"
const OLDER_TIMELINE = "/tide/activity/timeline*pageToken=t2*"
const SESSIONS = "/tide/activity/sessions*"
const OLDER_SESSIONS = "/tide/activity/sessions*pageToken=s2*"

const account = "account_01jf8zq3m27ab8c4d5e6f7g8ha" as AccountId
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const search = (at: number, query: string) => ({ kind: "search", at: new Date(at).toISOString(), query, product: null })
const session = (start: number, end: number) => ({
  startedAt: new Date(start).toISOString(),
  endedAt: new Date(end).toISOString(),
  pages: 3,
  read: 2,
  engaged: 1,
  style: "reading",
  engagedShare: 0.5
})

// Today's session and the searches in it, then one from two months back (another 30-day window) in an older session.
const today = session(NOW - 30 * MINUTE, NOW - 10 * MINUTE)
const recent = { items: [search(NOW - 15 * MINUTE, "effect atoms")], nextPageToken: null }
const recentWithOlder = { ...recent, nextPageToken: "t2" }
const older = { items: [search(NOW - 60 * DAY, "old search")], nextPageToken: null }
const newestSessions = { items: [today], nextPageToken: "s2" }
const olderSessions = { items: [session(NOW - 60 * DAY - 30 * MINUTE, NOW - 60 * DAY)], nextPageToken: null }

// Like the app's registry: an atom no screen reads stays 30 s.
const appRegistry = () => {
  const registry = AtomRegistry.make({ defaultIdleTTL: 30_000 })
  registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
  return registry
}

const render = async (registry = appRegistry()) => {
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <FormatProvider settings={{ timeZone: "UTC", hourCycle: "h23" }}>
          <TimelineView account={account} kinds={undefined} onShowEverything={() => {}} />
        </FormatProvider>
      </RegistryContext.Provider>
    )
  )
  return registry
}

const skeleton = () => document.querySelector("[aria-label='Loading your activity']")

describe("TimelineView", () => {
  it("shows the first page once the sessions it needs have loaded, without reading older sessions", async () => {
    await serve(TIMELINE, { status: 200, body: recent })
    await serve(SESSIONS, { status: 200, body: newestSessions })
    await serve(OLDER_SESSIONS, { status: 200, body: olderSessions })

    await render()
    await expect.element(page.getByText("Searched “effect atoms”")).toBeInTheDocument()

    expect(await answered(SESSIONS)).toBe(1)
    expect(await answered(OLDER_SESSIONS)).toBe(0)
  })

  it("reads older sessions once as older activity loads, keeping the pages it has", async () => {
    await serve(TIMELINE, { status: 200, body: recentWithOlder })
    await serve(OLDER_TIMELINE, { status: 200, body: older })
    await serve(SESSIONS, { status: 200, body: newestSessions })
    await serve(OLDER_SESSIONS, { status: 200, body: olderSessions })

    await render()
    await expect.element(page.getByText("Searched “old search”")).toBeInTheDocument()

    expect(await answered(SESSIONS)).toBe(1)
    expect(await answered(OLDER_SESSIONS)).toBe(1)
  })

  it("back on the timeline after the screen was left, it shows what it read before, not a skeleton", async () => {
    await serve(TIMELINE, { status: 200, body: recent })
    await serve(SESSIONS, { status: 200, body: { items: [today], nextPageToken: null } })

    // The registry's own tasks run on timers too, so faking them moves its whole clock.
    const registry = AtomRegistry.make({
      defaultIdleTTL: 30_000,
      scheduleTask: (task) => {
        const handle = setTimeout(task, 0)
        return () => clearTimeout(handle)
      }
    })
    registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
    await render(registry)
    await expect.element(page.getByText("Searched “effect atoms”")).toBeInTheDocument()

    // Two minutes on another screen: past the registry's 30 s idle time.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] })
    try {
      await unmountAll()
      vi.advanceTimersByTime(2 * MINUTE)
    } finally {
      vi.useRealTimers()
      holdDate(NOW + 2 * MINUTE)
    }
    await render(registry)

    expect(skeleton()).toBeNull()
    expect(document.body.textContent).toContain("Searched “effect atoms”")
  })
})
