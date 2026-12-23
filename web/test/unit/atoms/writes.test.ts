// Overlapping writes through the app's own atoms, against the preview's mock API over fetch. A slow write must not be
// interrupted by a quicker one after it: an interrupted request is aborted, so the server never sees it.
import { afterEach, assert, beforeAll, describe, it, vi } from "@effect/vitest"
import type { AccountId, SuggestionId } from "@envoyos/tide-domain/Ids"
import type { SuggestionStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { moveSuggestionAtom, openSuggestionsAtom } from "../../../src/atoms/suggestions.ts"
import { scheduleAtom } from "../../../src/features/calendar/atoms/calendar.ts"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { writeIsolated } from "../../../src/lib/isolatedWrite.ts"
import { ACTIONS } from "../../../src/preview/actions.ts"
import { mockApi } from "../../../src/preview/server/MockApi.ts"
import { PreviewStore } from "../../../src/preview/store.ts"
import { createAccount } from "../../../src/preview/world/setup.ts"
import { arriveSuggestion } from "../../../src/preview/world/toggles.ts"

// Writes about one of these suggestions take longer than the rest; reads answer at once.
const slow = new Set<string>()
let serve: (request: Request) => Promise<Response> = () => Promise.reject(new Error("No world"))

beforeAll(() => {
  // Real fetch semantics: an aborted request never reaches the server.
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    const path = new URL(request.url).pathname
    const ms = request.method === "GET" ? 0 : [...slow].some((id) => path.includes(id)) ? 40 : 5
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, ms)
      request.signal.addEventListener("abort", () => {
        clearTimeout(timer)
        reject(request.signal.reason)
      })
    })
    return serve(request)
  })
})

const disposals: Array<() => Promise<void>> = []
afterEach(async () => {
  slow.clear()
  await Promise.all(disposals.splice(0).map((dispose) => dispose()))
})

/** A fresh world with one account and two proposed posts, and a registry signed in to it, showing its open list. */
const worldOf = async () => {
  sessionStorage.clear()
  const store = new PreviewStore("newPerson", ACTIONS, Date.now(), "Europe/London")
  const api = mockApi(store)
  serve = api.handler
  store.act(createAccount(JSON.stringify({ handle: "overlap", colour: "#6461e8" })))
  const account = store.world.accounts.at(-1)!.account.id
  store.act(arriveSuggestion(account, "post", Date.now()))
  store.act(arriveSuggestion(account, "post", Date.now()))
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: "http://tide.test", csrf: "csrf" })
  const unmount = registry.mount(openSuggestionsAtom(account))
  disposals.push(async () => {
    unmount()
    await api.dispose()
  })
  const statusOf = (id: SuggestionId): SuggestionStatus | undefined =>
    store.world.suggestions.find((record) => record.suggestion.id === id)?.suggestion.status
  const [first, second] = await openIds(registry, account)
  return { account, registry, statusOf, first: first!, second: second! }
}

/** The ids in an account's open list once it has settled. */
const openIds = (registry: AtomRegistry.AtomRegistry, account: AccountId) =>
  new Promise<ReadonlyArray<SuggestionId>>((resolve) => {
    const cancel = registry.subscribe(openSuggestionsAtom(account), (result) => {
      if (!AsyncResult.isSuccess(result) || result.waiting) return
      queueMicrotask(cancel)
      resolve(result.value.items.map((suggestion) => suggestion.id))
    }, { immediate: true })
  })

describe("overlapping writes", () => {
  it("a quick skip lets a slower keep of another suggestion finish", async () => {
    const { account, registry, statusOf, first, second } = await worldOf()
    slow.add(first)

    const exits = await Promise.all([
      writeIsolated(registry, () => moveSuggestionAtom(account), { _tag: "Keep", id: first }),
      writeIsolated(registry, () => moveSuggestionAtom(account), { _tag: "Skip", id: second, reasons: [] })
    ])

    assert.deepStrictEqual(exits.map(Exit.isSuccess), [true, true])
    assert.deepStrictEqual([statusOf(first), statusOf(second)], ["kept", "skipped"])
    assert.deepStrictEqual(await openIds(registry, account), [first])
  })

  it("two blocks dragged in a row are both scheduled", async () => {
    const { registry, statusOf, first, second } = await worldOf()
    slow.add(first)
    const at = Date.now() + 86_400_000

    const exits = await Promise.all([
      writeIsolated(registry, scheduleAtom, { id: first, at }),
      writeIsolated(registry, scheduleAtom, { id: second, at: at + 3 * 3_600_000 })
    ])

    assert.deepStrictEqual(exits.map(Exit.isSuccess), [true, true])
    assert.deepStrictEqual([statusOf(first), statusOf(second)], ["scheduled", "scheduled"])
  })
})
