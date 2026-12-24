// The app's own atoms against the preview's mock API over fetch: overlapping writes, retrying a failed read, what
// reads again after a change, and the session a refused request ends.
import { assert, describe, it, vi } from "@effect/vitest"
import type { AccountId, SuggestionId } from "@envoyos/tide-domain/Ids"
import * as Cause from "effect/Cause"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Fiber from "effect/Fiber"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import type * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import * as Stream from "effect/Stream"

import { accountsAtom, scopedAccountsAtom } from "../../../src/atoms/accounts.ts"
import { currentUserAtom } from "../../../src/atoms/session.ts"
import { moveSuggestionAtom, openSuggestionsAtom, scopedOpenSuggestionsAtom } from "../../../src/atoms/suggestions.ts"
import { scheduleAtom } from "../../../src/features/calendar/atoms/calendar.ts"
import { postStoryAtom } from "../../../src/features/growth/atoms/results.ts"
import { setPostTagsAtom } from "../../../src/features/growth/atoms/whatWorks.ts"
import { homeWaitingAtom } from "../../../src/features/home/atoms/home.ts"
import { searchPages } from "../../../src/features/library/atoms/library.ts"
import { listCountsAtom } from "../../../src/features/people/atoms/people.ts"
import { writeIsolated } from "../../../src/lib/isolatedWrite.ts"
import { liveEventAtom } from "../../../src/lib/live.ts"
import { pageKey } from "../../../src/lib/paging.ts"
import { someoneWaits } from "../../../src/preview/world/growthActions.ts"
import { createAccount } from "../../../src/preview/world/setup.ts"
import { arriveSuggestion, setCapture } from "../../../src/preview/world/toggles.ts"
import { NOW } from "../../utils/FixedTime.ts"
import { PreviewApi } from "../../utils/PreviewApi.ts"
import { PreviewAtoms } from "../../utils/PreviewAtoms.ts"

const DAY = 86_400_000

const errorOf = (result: AsyncResult.AsyncResult<unknown, { readonly _tag: string }>) =>
  AsyncResult.isFailure(result) ? Option.getOrUndefined(Cause.findErrorOption(result.cause))?._tag : undefined

/** The first value of `atom` that `done` accepts. */
const until = <A>(atom: Atom.Atom<A>, done: (value: A) => boolean) =>
  Effect.gen(function*() {
    const { registry } = yield* PreviewAtoms
    const found = yield* AtomRegistry.toStream(registry, atom).pipe(Stream.filter(done), Stream.runHead)
    return Option.getOrThrow(found)
  })

/** An account's open list once it has settled: its ids, newest first. */
const openIds = (account: AccountId) =>
  Effect.gen(function*() {
    const { registry } = yield* PreviewAtoms
    const page = yield* AtomRegistry.getResult(registry, openSuggestionsAtom(account), { suspendOnWaiting: true })
    return page.items.map((suggestion) => suggestion.id)
  })

/** New person's world with one account and two proposed posts, its open list read. */
const twoPosts = Effect.gen(function*() {
  const { store } = yield* PreviewApi
  const { registry } = yield* PreviewAtoms
  store.act(createAccount(JSON.stringify({ handle: "overlap", colour: "#6461e8" })))
  const account = store.world.accounts.at(-1)!.account.id
  store.act(arriveSuggestion(account, "post", NOW))
  store.act(arriveSuggestion(account, "post", NOW))
  yield* AtomRegistry.mount(registry, openSuggestionsAtom(account))
  const [first, second] = yield* openIds(account)
  const statusOf = (id: SuggestionId) =>
    store.world.suggestions.find((record) => record.suggestion.id === id)?.suggestion.status
  return { account, statusOf, first: first!, second: second! }
})

describe("overlapping writes", () => {
  it.effect("a quick skip lets a slower keep of another suggestion finish", () =>
    Effect.gen(function*() {
      const { account, statusOf, first, second } = yield* twoPosts
      const { registry, hold } = yield* PreviewAtoms
      const move = (value: Parameters<ReturnType<typeof moveSuggestionAtom>["write"]>[1]) =>
        Effect.promise(() => writeIsolated(registry, () => moveSuggestionAtom(account), value))
      const keep = hold(first)

      const kept = yield* Effect.forkChild(move({ _tag: "Keep", id: first }))
      yield* keep.arrived
      const skipped = yield* move({ _tag: "Skip", id: second, reasons: [] })
      yield* keep.release
      const exits = [yield* Fiber.join(kept), skipped]

      assert.deepStrictEqual(exits.map(Exit.isSuccess), [true, true])
      assert.deepStrictEqual([statusOf(first), statusOf(second)], ["kept", "skipped"])
      assert.deepStrictEqual(yield* openIds(account), [first])
    }).pipe(Effect.provide(PreviewAtoms.layer("newPerson"))))

  it.effect("two blocks dragged in a row are both scheduled", () =>
    Effect.gen(function*() {
      const { statusOf, first, second } = yield* twoPosts
      const { registry, hold } = yield* PreviewAtoms
      const schedule = (id: SuggestionId, at: number) =>
        Effect.promise(() => writeIsolated(registry, scheduleAtom, { id, at }))
      const slow = hold(first)

      const scheduled = yield* Effect.forkChild(schedule(first, NOW + DAY))
      yield* slow.arrived
      const next = yield* schedule(second, NOW + DAY + 3 * 3_600_000)
      yield* slow.release
      const exits = [yield* Fiber.join(scheduled), next]

      assert.deepStrictEqual(exits.map(Exit.isSuccess), [true, true])
      assert.deepStrictEqual([statusOf(first), statusOf(second)], ["scheduled", "scheduled"])
    }).pipe(Effect.provide(PreviewAtoms.layer("newPerson"))))
})

describe("Try again on a list across the accounts shown", () => {
  it.effect("reads the account list again after it failed", () =>
    Effect.gen(function*() {
      const { registry, down } = yield* PreviewAtoms
      const read = Effect.exit(AtomRegistry.getResult(registry, scopedAccountsAtom, { suspendOnWaiting: true }))
      down.add("/accounts")
      yield* AtomRegistry.mount(registry, scopedAccountsAtom)
      const failed = yield* read

      down.clear()
      registry.refresh(scopedAccountsAtom)

      assert.deepStrictEqual([Exit.isFailure(failed), Exit.isSuccess(yield* read)], [true, true])
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))

  it.effect("reads an account's suggestions again after they failed", () =>
    Effect.gen(function*() {
      const { account, first, second } = yield* twoPosts
      const { registry, down } = yield* PreviewAtoms
      const read = Effect.exit(AtomRegistry.getResult(registry, scopedOpenSuggestionsAtom, { suspendOnWaiting: true }))
      down.add("/suggestions")
      registry.refresh(openSuggestionsAtom(account))
      yield* AtomRegistry.mount(registry, scopedOpenSuggestionsAtom)
      const failed = yield* read

      down.clear()
      registry.refresh(scopedOpenSuggestionsAtom)

      const ids = Exit.map(yield* read, (suggestions) => suggestions.map((suggestion) => suggestion.id))
      assert.deepStrictEqual([Exit.isFailure(failed), ids], [true, Exit.succeed([first, second])])
    }).pipe(Effect.provide(PreviewAtoms.layer("newPerson"))))
})

describe("saving a post's tags", () => {
  it.effect("reads the post's story again with the new tags", () =>
    Effect.gen(function*() {
      const { store } = yield* PreviewApi
      const { registry } = yield* PreviewAtoms
      const post = [...store.world.posts.values()].find((each) => each.own !== undefined && each.own !== null)!
      const id = post.card.post.id
      const story = postStoryAtom(id)
      yield* AtomRegistry.mount(registry, story)
      yield* AtomRegistry.getResult(registry, story)

      const exit = yield* Effect.promise(() =>
        writeIsolated(registry, setPostTagsAtom, {
          id,
          tags: { format: "question", length: "short", hook: "A question", topics: ["pricing"] }
        })
      )

      const read = yield* until(story, (each) => AsyncResult.isSuccess(each) && each.value.tags?.hook === "A question")
      assert.isTrue(Exit.isSuccess(exit))
      assert.deepStrictEqual(AsyncResult.isSuccess(read) && read.value.tags?.topics, ["pricing"])
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))
})

describe("a Library search over the past day", () => {
  it.effect("dates each read from when it runs", () =>
    Effect.gen(function*() {
      const { registry, requests } = yield* PreviewAtoms
      const page = searchPages.page(pageKey(JSON.stringify({ search: { since: "day" } }), ""))
      const fromOf = () => requests.findLast((url) => url.pathname.endsWith("/library/posts"))?.searchParams.get("from")
      yield* AtomRegistry.mount(registry, page)
      yield* AtomRegistry.getResult(registry, page)
      const before = fromOf()

      vi.setSystemTime(NOW + DAY)
      registry.refresh(page)
      yield* AtomRegistry.getResult(registry, page, { suspendOnWaiting: true })

      assert.deepStrictEqual([Date.parse(before!), Date.parse(fromOf()!)], [NOW - DAY, NOW])
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))
})

describe("Home's counts", () => {
  it.effect("the badge counts every suggestion awaiting review, past a page of them, from one summary per account", () =>
    Effect.gen(function*() {
      const { store } = yield* PreviewApi
      const { registry, requests } = yield* PreviewAtoms
      store.act(createAccount(JSON.stringify({ handle: "overlap", colour: "#6461e8" })))
      const account = store.world.accounts.at(-1)!.account.id
      for (let n = 0; n < 105; n++) store.act(arriveSuggestion(account, "post", NOW))

      yield* AtomRegistry.mount(registry, homeWaitingAtom)
      const count = yield* until(homeWaitingAtom, (waiting) => waiting !== undefined)

      assert.deepStrictEqual(
        [count, requests.filter((url) => url.pathname.startsWith("/tide/suggestions")).map((url) => url.pathname)],
        [105, ["/tide/suggestions/summary"]]
      )
    }).pipe(Effect.provide(PreviewAtoms.layer("newPerson"))))
})

describe("People's counts", () => {
  it.effect("read again when who waits changes, not on every parsed capture", () =>
    Effect.gen(function*() {
      const { store } = yield* PreviewApi
      const { registry, requests, requested } = yield* PreviewAtoms
      const account = store.world.accounts[0]!.account.id
      const reads = (path: string) => requests.filter((url) => url.pathname === path).length
      // An event the store sends before the stream listens is never heard: wait for the stream to listen.
      const listening = Deferred.makeUnsafe<void>()
      const onLive = store.onLive.bind(store)
      store.onLive = (listener) => {
        const stop = onLive(listener)
        Deferred.doneUnsafe(listening, Effect.void)
        return stop
      }
      yield* AtomRegistry.mount(registry, accountsAtom)
      yield* AtomRegistry.mount(registry, listCountsAtom(account))
      yield* AtomRegistry.mount(registry, liveEventAtom)
      yield* Deferred.await(listening)
      yield* AtomRegistry.getResult(registry, listCountsAtom(account))

      const accountsRead = requested("/tide/accounts")
      store.act(setCapture("fresh", NOW))
      yield* accountsRead
      yield* AtomRegistry.getResult(registry, accountsAtom, { suspendOnWaiting: true })
      const afterCapture = reads("/tide/lists")
      const listsRead = requested("/tide/lists")
      store.act(someoneWaits(NOW))
      yield* listsRead

      assert.deepStrictEqual([afterCapture, reads("/tide/lists")], [1, 2])
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))
})

describe("a request the server refuses as signed out", () => {
  it.effect("reads the session again, once: the session's own refusal doesn't ask again", () =>
    Effect.gen(function*() {
      const { store } = yield* PreviewApi
      const { registry, requests, requested } = yield* PreviewAtoms
      const reads = (path: string) => requests.filter((url) => url.pathname === path).length
      yield* AtomRegistry.mount(registry, currentUserAtom)
      yield* AtomRegistry.getResult(registry, currentUserAtom)

      store.set("live", "signedOut")
      const sessionRead = requested("/tide/auth/session")
      yield* AtomRegistry.mount(registry, accountsAtom)
      yield* sessionRead
      const session = yield* until(currentUserAtom, AsyncResult.isFailure)
      const accounts = yield* until(accountsAtom, AsyncResult.isFailure)

      assert.deepStrictEqual(
        [errorOf(session), errorOf(accounts), reads("/tide/auth/session")],
        ["Unauthenticated", "Unauthenticated", 2]
      )
    }).pipe(Effect.provide(PreviewAtoms.layer("heavy"))))
})
