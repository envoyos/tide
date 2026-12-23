// The app's own atoms against the preview's mock API over fetch: overlapping writes, and retrying a failed read.
import { afterEach, assert, beforeAll, describe, it, vi } from "@effect/vitest"
import type { AccountId, SuggestionId } from "@envoyos/tide-domain/Ids"
import type { SuggestionStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import type * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { scopedAccountsAtom } from "../../../src/atoms/accounts.ts"
import { moveSuggestionAtom, openSuggestionsAtom, scopedOpenSuggestionsAtom } from "../../../src/atoms/suggestions.ts"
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
// Reads of these paths fail as a dropped connection does, until taken out.
const down = new Set<string>()
let serve: (request: Request) => Promise<Response> = () => Promise.reject(new Error("No world"))

beforeAll(() => {
  // Real fetch semantics: an aborted request never reaches the server.
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    const path = new URL(request.url).pathname
    if (request.method === "GET" && down.has(path.replace(/^\/tide/, ""))) throw new TypeError("Failed to fetch")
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
  down.clear()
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

/** A read's next answer: its value or its failure, once it is no longer waiting. */
const settled = <A, E>(registry: AtomRegistry.AtomRegistry, atom: Atom.Atom<AsyncResult.AsyncResult<A, E>>) =>
  new Promise<AsyncResult.Success<A, E> | AsyncResult.Failure<A, E>>((resolve) => {
    const cancel = registry.subscribe(atom, (result) => {
      if (AsyncResult.isInitial(result) || result.waiting) return
      queueMicrotask(() => cancel())
      resolve(result)
    }, { immediate: true })
  })

/** The ids in an account's open list once it has settled. */
const openIds = async (registry: AtomRegistry.AtomRegistry, account: AccountId) => {
  const result = await settled(registry, openSuggestionsAtom(account))
  return AsyncResult.isSuccess(result) ? result.value.items.map((suggestion) => suggestion.id) : []
}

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

describe("Try again on a list across the accounts shown", () => {
  it("reads the account list again after it failed", async () => {
    const { registry } = await worldOf()
    down.add("/accounts")
    registry.mount(scopedAccountsAtom)
    assert.isTrue(AsyncResult.isFailure(await settled(registry, scopedAccountsAtom)))

    down.clear()
    registry.refresh(scopedAccountsAtom)

    assert.isTrue(AsyncResult.isSuccess(await settled(registry, scopedAccountsAtom)))
  })

  it("reads an account's suggestions again after they failed", async () => {
    const { account, registry, first, second } = await worldOf()
    down.add("/suggestions")
    registry.refresh(openSuggestionsAtom(account))
    registry.mount(scopedOpenSuggestionsAtom)
    assert.isTrue(AsyncResult.isFailure(await settled(registry, scopedOpenSuggestionsAtom)))

    down.clear()
    registry.refresh(scopedOpenSuggestionsAtom)

    const result = await settled(registry, scopedOpenSuggestionsAtom)
    assert.deepStrictEqual(AsyncResult.isSuccess(result) && result.value.map((suggestion) => suggestion.id), [
      first,
      second
    ])
  })
})
