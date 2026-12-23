import { useAtomValue } from "@effect/atom-react/Hooks"
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, describe, expect, it } from "@effect/vitest"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page, userEvent } from "vitest/browser"

import { rebuildsAtom } from "../../../src/features/settings/atoms/settings.ts"
import { RebuildControls } from "../../../src/features/settings/components/RebuildControls.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"
import { answered, serve } from "../server.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const REBUILDS = "/tide/captures/rebuilds"
const RESTORES = "/tide/captures/restores"

// A run as the server sends it.
const run = (changes: Record<string, unknown>) => ({
  id: "rebuild_01jf8zq3m27ab8c4d5e6f7g8ha",
  kind: "rebuild",
  dryRun: true,
  status: "running",
  selection: { from: null, to: null, belowVersion: null, statuses: [] },
  total: 20,
  done: 0,
  failed: 0,
  parserVersion: 3,
  report: null,
  restore: null,
  error: null,
  startedAt: "2026-12-24T09:00:00.000Z",
  finishedAt: null,
  ...changes
})

const dryRun = run({})
const previewed = run({
  status: "done",
  done: 20,
  report: { sampled: 20, failuresBefore: 643, failuresAfter: 0, tables: { posts: { added: 120, changed: 4 } } },
  finishedAt: "2026-12-24T09:01:00.000Z"
})
const rebuilding = run({ id: "rebuild_01jf8zq3m27ab8c4d5e6f7g8hb", dryRun: false, total: 300 })

const extension = {
  id: "device_01jf8zq3m27ab8c4d5e6f7g8ha",
  userId: "user_01jf8zq3m27ab8c4d5e6f7g8hb",
  name: "Chrome on the laptop",
  scopes: ["ingest", "read"],
  createdAt: "2026-12-14T12:00:00.000Z",
  lastUsedAt: "2026-12-24T08:00:00.000Z",
  revokedAt: null
}

// The controls over the list the server sends, as Settings shows them.
function Controls() {
  const rebuilds = useAtomValue(rebuildsAtom)
  return AsyncResult.isSuccess(rebuilds) ? <RebuildControls rebuilds={rebuilds.value} /> : null
}

const render = async () => {
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <Controls />
      </RegistryContext.Provider>
    )
  )
}

describe("RebuildControls", () => {
  it("a dry run first: what it would change shows, then the rebuild starts once confirmed", async () => {
    // The list, the dry run started, the list while it runs, then done; the rebuild started, then the list with it.
    await serve(
      REBUILDS,
      { status: 200, body: [] },
      { status: 200, body: dryRun },
      { status: 200, body: [dryRun] },
      { status: 200, body: [previewed] },
      { status: 200, body: rebuilding },
      { status: 200, body: [rebuilding, previewed] }
    )
    await serve("/tide/devices", { status: 200, body: [] })
    await render()

    await userEvent.click(page.getByRole("button", { name: "Try a dry run" }))
    await expect.element(page.getByText("Would add 120 posts and change 4 posts. Failures: 643 now, 0 after."), {
      timeout: 5_000
    }).toBeVisible()
    await userEvent.click(page.getByRole("button", { name: "Rebuild all captures" }))
    await userEvent.click(page.getByRole("button", { name: "Rebuild", exact: true }))

    await expect.element(page.getByRole("button", { name: "Rebuild all captures" })).not.toBeInTheDocument()
    await expect.element(page.getByRole("button", { name: "Try a dry run" })).toBeDisabled()
    expect(await answered(REBUILDS)).toBeGreaterThanOrEqual(5)
  })

  it("a restore: confirmed, naming the extension used last for batches that don't name theirs", async () => {
    const restoring = run({ id: "rebuild_01jf8zq3m27ab8c4d5e6f7g8hc", kind: "restore", dryRun: false, total: 0 })
    await serve(REBUILDS, { status: 200, body: [] }, { status: 200, body: [restoring] })
    await serve(RESTORES, { status: 200, body: restoring })
    await serve("/tide/devices", { status: 200, body: [extension] })
    await render()

    await userEvent.click(page.getByRole("button", { name: "Restore", exact: true }))
    await expect.element(page.getByText(/marked as from Chrome on the laptop/)).toBeVisible()
    await userEvent.click(page.getByRole("alertdialog").getByRole("button", { name: "Restore", exact: true }))

    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument()
    expect(await answered(RESTORES)).toBe(1)
    await expect.element(page.getByRole("button", { name: "Restore", exact: true })).toBeDisabled()
  })
})
