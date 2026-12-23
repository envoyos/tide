import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, describe, expect, it } from "@effect/vitest"
import { Account, Handle } from "@envoyos/tide-domain/accounts/Account"
import { AccountId, UserId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page, userEvent } from "vitest/browser"

import { ExperimentsTab } from "../../../src/features/growth/components/ExperimentsTab.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"
import { answered, serve } from "../server.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const ACCOUNT = new Account({
  id: AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8h1"),
  userId: UserId.make("user_01jf8zq3m27ab8c4d5e6f7g8h1"),
  xUserId: null,
  handle: Handle.make("sample123"),
  colour: "#6461e8",
  role: "main",
  verifiedAt: null,
  createdAt: DateTime.makeUnsafe(0),
  archivedAt: null
})

// An experiment as the server sends it: `n` picks its id.
const experiment = (n: number, status: "running" | "done") => ({
  id: `experiment_01jf8zq3m27ab8c4d5e6f7g8${String(n).padStart(2, "0")}`,
  accountId: ACCOUNT.id,
  question: `Question ${n}`,
  variable: "hook",
  arms: [{ name: "Question", value: "Open with a question" }, { name: "Statement", value: "Open with a claim" }],
  minPerArm: 5,
  status,
  startedAt: "2026-12-01T09:00:00.000Z",
  endsAt: "2026-12-31T09:00:00.000Z",
  finishedAt: status === "done" ? "2026-12-20T09:00:00.000Z" : null,
  verdict: status === "done" ? "Questions won." : null,
  lessonId: null
})

const arm = (name: string) => ({
  name,
  posts: 2,
  open: 1,
  medianRelativeImpressions: null,
  medianRelativeEngagement: null,
  interval: null
})

const render = async () => {
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <ExperimentsTab account={ACCOUNT} />
      </RegistryContext.Provider>
    )
  )
}

describe("ExperimentsTab", () => {
  it("reads the running experiments' state, and a finished one's only once Finished is opened", async () => {
    const running = experiment(0, "running")
    const finished = Array.from({ length: 20 }, (_, n) => experiment(n + 1, "done"))
    await serve("/tide/experiments*", { status: 200, body: [running, ...finished] })
    await serve("/tide/experiments/*", {
      status: 200,
      body: { experiment: running, state: { arms: [arm("Question"), arm("Statement")], due: false } }
    })
    await render()

    await expect.element(page.getByText("Question 0")).toBeVisible()
    await expect.element(page.getByLabelText("Loading the experiment").first()).not.toBeInTheDocument()
    expect(await answered("/tide/experiments/*")).toBe(1)

    await userEvent.click(page.getByText("Finished (20)"))
    await expect.element(page.getByText("Question 20")).toBeVisible()
    await expect.element(page.getByLabelText("Loading the experiment").first()).not.toBeInTheDocument()
    expect(await answered("/tide/experiments/*")).toBe(21)
  })
})
