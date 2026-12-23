import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, describe, expect, it } from "@effect/vitest"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page } from "vitest/browser"

import { TimelineView } from "../../../src/features/activity/components/TimelineView.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"
import { answered, serve } from "../server.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const TIMELINE = "/tide/activity/timeline*"
const OLDER_TIMELINE = "/tide/activity/timeline*pageToken=t2*"
const SESSIONS = "/tide/activity/sessions*"
const OLDER_SESSIONS = "/tide/activity/sessions*pageToken=s2*"

const account = "account_01jf8zq3m27ab8c4d5e6f7g8ha" as AccountId
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const now = Date.now()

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
const today = session(now - 30 * MINUTE, now - 10 * MINUTE)
const recent = { items: [search(now - 15 * MINUTE, "effect atoms")], nextPageToken: null }
const recentWithOlder = { ...recent, nextPageToken: "t2" }
const older = { items: [search(now - 60 * DAY, "old search")], nextPageToken: null }
const newestSessions = { items: [today], nextPageToken: "s2" }
const olderSessions = { items: [session(now - 60 * DAY - 30 * MINUTE, now - 60 * DAY)], nextPageToken: null }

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
        <TimelineView account={account} kinds={undefined} timeZone="UTC" onShowEverything={() => {}} />
      </RegistryContext.Provider>
    )
  )
  return registry
}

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
})
