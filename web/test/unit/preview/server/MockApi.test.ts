import { assert, describe, layer } from "@effect/vitest"
import { draftOfAngle } from "@envoyos/tide-domain/ask/Angles"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { SMART_LISTS } from "@envoyos/tide-domain/people/SmartLists"
import { reviewText } from "@envoyos/tide-domain/review/Review"
import { mediaOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft } from "@envoyos/tide-domain/suggestions/Lifecycle"
import * as AgUiSchema from "effect/ai/AgUiSchema"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Schema from "effect/Schema"
import { reviewsHandler } from "../../../../src/preview/server/reviews.ts"
import { CANNED_WORDS, cannedTurn, failedTurn, newConversation, wordsTurn } from "../../../../src/preview/world/asks.ts"
import { openWindow, raiseHealthFlag, someoneWaits } from "../../../../src/preview/world/growthActions.ts"
import { arriveSuggestion } from "../../../../src/preview/world/toggles.ts"
import { PreviewApi } from "../../../utils/PreviewApi.ts"

const SCENARIOS = [
  { name: "New person", layer: PreviewApi.layer("newPerson") },
  { name: "Heavy", layer: PreviewApi.layer("heavy") }
]

for (const scenario of SCENARIOS) {
  layer(scenario.layer)(`the mock API, ${scenario.name}`, (it) => {
    describe("the person", () => {
      it.effect("GET /auth/session, /settings, /devices, /security/events, /telegram/link, /cycles", () =>
        Effect.gen(function*() {
          const { client } = yield* PreviewApi
          const session = yield* client.session.current()
          yield* client.settings.get()
          yield* client.devices.list()
          yield* client.security.events({ query: {} })
          yield* client.telegram.link()
          yield* client.mcp.config()
          yield* client.cycles.list({ query: {} })
          yield* client.captures.health()
          yield* client.me.storage()
          yield* client.system.version()
          assert.strictEqual(session.via, "session")
        }))

      it.effect("POST /devices/pairings: a code that works 10 minutes; GET /overlay: nothing", () =>
        Effect.gen(function*() {
          const { client } = yield* PreviewApi
          const before = Date.now()
          const pairing = yield* client.devices.pairing({
            payload: { name: "Chrome on macOS", scopes: ["ingest", "read", "ask"] }
          })
          const overlay = yield* client.overlay.read({ query: {} })
          const lasts = pairing.expiresAt.epochMilliseconds - before
          assert.isTrue(lasts >= 10 * 60_000 && lasts < 10 * 60_000 + 5_000)
          assert.deepStrictEqual([overlay.accounts, overlay.posts, overlay.people], [[], [], []])
        }))
    })

    describe("accounts", () => {
      it.effect("GET /accounts and /accounts/overview: the same accounts", () =>
        Effect.gen(function*() {
          const { client } = yield* PreviewApi
          const accounts = yield* client.accounts.list({ query: {} })
          const overviews = yield* client.accounts.overview()
          yield* client.accounts.list({ query: { archived: "true" } })
          assert.deepStrictEqual(
            overviews.map((overview) => overview.account.handle),
            accounts.map((account) => account.handle)
          )
        }))
    })

    describe("each account's screens", () => {
      it.effect("suggestions, their details, images and targets; plans, digests, checks, goals and memory", () =>
        Effect.gen(function*() {
          const { client } = yield* PreviewApi
          const accounts = yield* client.accounts.list({ query: {} })
          yield* Effect.forEach(accounts, (account) =>
            Effect.gen(function*() {
              const query = { account: account.id }
              const { items } = yield* client.suggestions.list({ query: { ...query, pageSize: 100 } })
              yield* Effect.forEach(items, (suggestion) =>
                Effect.gen(function*() {
                  yield* client.suggestions.get({ params: { id: suggestion.id } })
                  yield* Effect.forEach(
                    mediaOf(effectiveDraft(suggestion)),
                    (id) => client.media.link({ params: { id } })
                  )
                  if (suggestion.targetPostId !== null) {
                    yield* client.library.get({ params: { id: suggestion.targetPostId } })
                  }
                }))
              yield* client.suggestions.feedback({ query })
              yield* client.plan.week({ query })
              yield* client.brief.get({ query })
              yield* client.plan.timing({ query: { ...query, kind: "post", count: 6 } })
              yield* client.suggestions.list({
                query: { ...query, status: ["posted", "skipped", "expired"], since: DateTime.makeUnsafe(0) }
              })
              yield* client.memory.list({ query })
              yield* client.memory.history({ query })
              yield* client.memory.context({ query })
            }))
          yield* client.memory.list({ query: { status: ["active", "proposed", "retired"] } })
          yield* client.memory.history({ query: {} })
          yield* client.memory.context({ query: {} })
        }))

      it.effect("captured posts, people, mentions, activity, feeds and results", () =>
        Effect.gen(function*() {
          const { client } = yield* PreviewApi
          const accounts = yield* client.accounts.list({ query: {} })
          yield* client.library.search({ query: { media: "any" } })
          yield* client.library.saved({ query: {} })
          yield* client.people.search({ query: { q: "a" } })
          yield* client.people.person({ params: { handle: "anabuilds" } })
          yield* Effect.forEach(accounts, (account) =>
            Effect.gen(function*() {
              const query = { account: account.id }
              const feed = yield* client.library.feed({ query })
              yield* Effect.forEach(feed.items, (entry) =>
                Effect.all([
                  client.library.get({ params: { id: entry.card.post.id } }),
                  client.library.thread({ params: { id: entry.card.post.id } })
                ]))
              yield* client.library.trending({ query })
              yield* Effect.forEach(SMART_LISTS, (list) => client.people.list({ params: { list }, query }))
              yield* client.people.history({ params: { handle: "anabuilds" }, query })
              yield* client.mentions.mentions({ query })
              yield* client.mentions.notifications({ query })
              yield* client.activity.timeline({ query })
              yield* client.activity.sessions({ query })
              yield* client.activity.reading({ query })
              yield* client.activity.links({ query })
              yield* client.activity.searches({ query })
              yield* client.activity.videos({ query })
              yield* client.feeds.mix({ query })
              yield* client.feeds.trends({ query })
              yield* client.feeds.recommendations({ query })
              yield* client.feeds.niche({ query })
              const results = yield* client.results.posts({ query })
              yield* Effect.forEach(
                results.items,
                (result) => client.results.post({ params: { id: result.card.post.id } })
              )
              yield* client.results.patterns({ query })
              yield* client.results.audience({ query })
              yield* client.results.growth({ query })
            }))
        }))
    })
    describe("niche", () => {
      it.effect("GET /feeds/mix: a topic for each of more than three pillars", () =>
        Effect.gen(function*() {
          const { client } = yield* PreviewApi
          const accounts = yield* client.accounts.list({ query: {} })
          const pillars = ["Effect", "Typed errors", "Schemas", "Layers", "Streams"]
          yield* Effect.forEach(accounts, (account) =>
            Effect.gen(function*() {
              yield* client.memory.create({
                payload: {
                  scope: "account",
                  account: account.id,
                  kind: "brief",
                  field: "pillars",
                  text: `Pillars: ${pillars.join(", ")}`,
                  data: { _tag: "pillars", values: pillars },
                  source: "owner"
                }
              })
              const mix = yield* client.feeds.mix({ query: { account: account.id } })
              if (mix.posts > 0) assert.deepStrictEqual(mix.topics.map(({ topic }) => topic), pillars)
            }))
        }))
    })

    describe("growth", () => {
      it.effect("waiting, windows, by tag, sources, best times, progress, health and experiments, after god mode", () =>
        Effect.gen(function*() {
          const { client, store } = yield* PreviewApi
          const accounts = yield* client.accounts.list({ query: {} })
          if (accounts.length > 0) {
            store.act(openWindow(Date.now()))
            store.act(someoneWaits(Date.now()))
            store.act(raiseHealthFlag(Date.now()))
          }
          yield* client.results.healthToday()
          yield* client.people.waiting({ query: {} })
          yield* client.windows.list({ query: {} })
          yield* client.results.progress({ query: {} })
          yield* client.results.sources({ query: {} })
          yield* Effect.forEach(accounts, (account) =>
            Effect.gen(function*() {
              const query = { account: account.id }
              const waiting = yield* client.people.waiting({ query })
              yield* client.windows.list({ query })
              yield* client.results.byTag({ query })
              yield* client.results.byTag({ query: { ...query, days: "90" } })
              yield* client.results.sources({ query: { ...query, days: "28" } })
              yield* client.results.bestTimes({ query })
              yield* client.results.progress({ query })
              yield* client.results.health({ query })
              const experiments = yield* client.experiments.list({ query })
              yield* Effect.forEach(
                experiments,
                (experiment) => client.experiments.get({ params: { id: experiment.id } })
              )
              const running = experiments.find((experiment) => experiment.status === "running")
              if (running !== undefined) yield* client.experiments.abandon({ params: { id: running.id } })
              const own = (yield* client.results.posts({ query })).items[0]
              if (own !== undefined) {
                yield* client.results.tags({
                  params: { id: own.card.post.id },
                  payload: { hook: "a question", format: "take", topics: ["pricing"], length: "short" }
                })
              }
              for (const { person } of waiting.items) {
                const detail = yield* client.people.person({ params: { handle: person.handle } })
                assert.strictEqual(detail.profile.id, person.id)
              }
              const first = waiting.items[0]
              if (first !== undefined) {
                yield* client.people.done({ params: { xUserId: first.person.id }, payload: { account: account.id } })
              }
            }))
        }))
    })

    describe("ask and the models", () => {
      it.effect("GET /models/status, /models/spend; Ask's conversations, threads, a new one, a kept angle and a check", () =>
        Effect.gen(function*() {
          const { client } = yield* PreviewApi
          yield* client.models.status()
          yield* client.models.spend({ query: { days: 30 } })
          const { items } = yield* client.ask.conversations({ query: {} })
          const threads = yield* Effect.forEach(
            items,
            (conversation) => client.ask.thread({ params: { id: conversation.id } })
          )
          yield* client.ask.start({ payload: { surface: "web" } })
          yield* client.ask.uploadScreenshot({
            payload: { contentType: "image/png", bytes: 1024, sha256: "0".repeat(64) }
          })
          const accounts = yield* client.accounts.list({ query: {} })
          yield* Effect.forEach(
            accounts,
            (account) =>
              Effect.gen(function*() {
                const notes = yield* client.ask.check({
                  payload: { account: account.id, draft: { kind: "post", text: "Shipping Friday." } }
                })
                assert.deepStrictEqual(notes, [])
              })
          )
          const angle =
            threads.flatMap((thread) =>
              thread.messages.flatMap((message) =>
                message.parts.flatMap((part) => part.type === "angles" ? [{ thread, angle: part.angles[1]! }] : [])
              )
            )[0]
          if (angle !== undefined) {
            yield* client.ask.keepAngle({
              params: { id: angle.thread.conversation.id, angleId: angle.angle.id },
              payload: { open: true, edited: draftOfAngle(angle.angle) }
            })
          }
        }))

      it.effect("streams every canned AG-UI event as the API's schema decodes it", () =>
        Effect.gen(function*() {
          const { store: { world } } = yield* PreviewApi
          const at = Date.now()
          const record = newConversation(
            world,
            { account: null, subject: { _tag: "Post", postId: "1" as XPostId } },
            at
          )
          const events = [
            cannedTurn(world, record, "run-1", at),
            wordsTurn(world, record.conversation.id, "run-2", CANNED_WORDS.overBudget, at),
            failedTurn(world, record.conversation.id, "run-3", at)
          ].flatMap((turn) => turn.events)
          const decoded = events.map((event) =>
            Schema.decodeUnknownSync(Schema.fromJsonString(AgUiSchema.Event))(JSON.stringify(event))
          )
          assert.deepStrictEqual(decoded, events)
        }))
    })
  })
}

layer(PreviewApi.layer("newPerson"))("the new person's world", (it) => {
  it.effect("has no accounts, nothing in the library and no one in a circle", () =>
    Effect.gen(function*() {
      const { client } = yield* PreviewApi
      const accounts = yield* client.accounts.list({ query: {} })
      const saved = yield* client.library.saved({ query: {} })
      const posts = yield* client.library.search({ query: {} })
      const person = yield* client.people.person({ params: { handle: "anabuilds" } })
      assert.deepStrictEqual(
        [accounts, saved.items, posts.items, person.standing],
        [[], [], [], {
          circle: null,
          reply: null
        }]
      )
    }))
})

layer(PreviewApi.layer("heavy"))("the heavy world", (it) => {
  it.effect("fills every account's activity, mentions, notifications and the brief's people", () =>
    Effect.gen(function*() {
      const { client } = yield* PreviewApi
      const accounts = yield* client.accounts.list({ query: {} })
      const counts = yield* Effect.forEach(accounts, (account) =>
        Effect.gen(function*() {
          const query = { account: account.id }
          const brief = yield* client.brief.get({ query })
          return [
            (yield* client.activity.timeline({ query })).items.length,
            (yield* client.activity.sessions({ query })).items.length,
            (yield* client.activity.reading({ query })).items.length,
            (yield* client.activity.links({ query })).items.length,
            (yield* client.activity.searches({ query })).items.length,
            (yield* client.activity.videos({ query })).items.length,
            (yield* client.mentions.mentions({ query })).items.length,
            (yield* client.mentions.notifications({ query })).items.length,
            (yield* client.people.waiting({ query })).items.length,
            (yield* client.library.search({ query: { ...query, did: "liked" } })).items.length,
            brief.sections.filter((section) => section.kind === "people").length
          ]
        }))
      assert.isTrue(accounts.length === 2)
      for (const each of counts) assert.isTrue(each.every((count) => count > 0), `empty in ${each.join(", ")}`)
      assert.isTrue((yield* client.library.saved({ query: {} })).items.length > 0)
    }))

  it.effect("lists each person with the counts their history shows", () =>
    Effect.gen(function*() {
      const { client } = yield* PreviewApi
      const accounts = yield* client.accounts.list({ query: {} })
      yield* Effect.forEach(accounts, (account) =>
        Effect.gen(function*() {
          const query = { account: account.id }
          const seen = new Set<string>()
          for (const list of SMART_LISTS) {
            const { items } = yield* client.people.list({ params: { list }, query })
            if (list !== "rising" && list !== "unfollowed") assert.isTrue(items.length > 0, `${list} is empty`)
            for (const person of items) {
              if (seen.has(person.profile.handle)) continue
              seen.add(person.profile.handle)
              const history = yield* client.people.history({
                params: { handle: person.profile.handle },
                query: { ...query, pageSize: 100 }
              })
              const from = (direction: string) => history.items.filter((each) => each.direction === direction).length
              assert.deepStrictEqual(
                [person.fromThem, person.fromAccount],
                [from("fromThem"), from("fromAccount")],
                `@${person.profile.handle}`
              )
            }
          }
        }))
    }))

  it.effect("answers draft reviews with the server's statuses", () =>
    Effect.gen(function*() {
      const { store } = yield* PreviewApi
      const reviews = reviewsHandler(store)
      const draft =
        store.world.suggestions.find(({ suggestion }) =>
          suggestion.status === "proposed" && reviewText(effectiveDraft(suggestion)).length > 20
        )!.suggestion
      const text = reviewText(effectiveDraft(draft))
      const send = (path: string, body?: unknown, method = body === undefined ? "GET" : "POST") =>
        Effect.promise(() =>
          reviews(new Request(`http://preview.test/reviews/${path}`, { method, body: JSON.stringify(body) }))
        )
      const approve = (content: string) => send(draft.id, { approved: true, content, images: [], comments: false })

      const statuses = []
      for (let copy = 0; copy < 6; copy++) statuses.push((yield* approve(text.slice(0, 20))).status)
      statuses.push((yield* approve("Not in the draft")).status)
      statuses.push((yield* send("suggestion_unknown")).status)
      store.set("reviewsOff", true)
      statuses.push((yield* approve(text)).status)
      const listed = yield* send(draft.id)
      const inventory = yield* Effect.promise(() => listed.json())
      assert.deepStrictEqual(statuses, [201, 201, 201, 201, 201, 409, 409, 404, 403])
      assert.deepStrictEqual([inventory.enabled, inventory.remaining, inventory.reviews.length], [false, 0, 5])
    }))

  it.effect("makes a reply to a mention arrive", () =>
    Effect.gen(function*() {
      const { client, store } = yield* PreviewApi
      const before = store.world.suggestions.length
      store.act(arriveSuggestion(null, "mentionReply", Date.now()))
      assert.strictEqual(store.world.suggestions.length, before + 1)
      yield* client.accounts.list({ query: {} })
    }))
})

layer(PreviewApi.layer("heavy"))("the mock API's list filters", (it) => {
  it.effect("refuse a value the filter doesn't know with a 400, not an empty list", () =>
    Effect.gen(function*() {
      const { client, fetch } = yield* PreviewApi
      const [account] = yield* client.accounts.list({ query: {} })
      const statusOf = (path: string) =>
        Effect.promise(() => fetch("http://preview.test/tide" + path)).pipe(Effect.map((response) => response.status))
      const statuses = yield* Effect.forEach([
        `/suggestions?account=${account!.id}&status=proposed&status=kept`,
        `/suggestions?account=${account!.id}&status=porposed`,
        `/suggestions?account=${account!.id}&priority=soon`,
        `/activity/timeline?account=${account!.id}&kinds=reads`,
        "/memory?status=archived",
        "/memory/context?people=nobody",
        "/overlay?postIds=1&postIds=not-a-post",
        "/overlay?handles=%40someone"
      ], statusOf)
      assert.deepStrictEqual(statuses, [200, 400, 400, 400, 400, 400, 400, 400])
    }))
})
