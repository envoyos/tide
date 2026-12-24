import { assert, describe, it } from "@effect/vitest"
import type { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { ACTIONS } from "../../../src/preview/actions.ts"
import { PreviewStore } from "../../../src/preview/store.ts"
import { moveSuggestion } from "../../../src/preview/world/moves.ts"
import { arriveSuggestion } from "../../../src/preview/world/toggles.ts"
import { NOW } from "../../utils/FixedTime.ts"
import { PreviewApi } from "../../utils/PreviewApi.ts"

const MADE = NOW - 3 * 3_600_000
const KEPT = NOW - 2 * 3_600_000

/** The tab reloaded: a new store plays what the last one saved. */
const reload = () => new PreviewStore("heavy", ACTIONS, NOW, "Europe/London")

describe("PreviewStore", () => {
  it("a reload plays saved actions at the times they were made", () => {
    sessionStorage.clear()
    const first = new PreviewStore("heavy", ACTIONS, NOW, "Europe/London")
    first.act(arriveSuggestion(null, "post", MADE))
    const id = first.world.suggestions[0]!.suggestion.id
    first.act(moveSuggestion(id, JSON.stringify({ _tag: "keep" }), KEPT))

    const reloaded = new PreviewStore("heavy", ACTIONS, NOW, "Europe/London")
    const { suggestion, events } = reloaded.world.suggestions.find((record) => record.suggestion.id === id)!
    assert.deepStrictEqual(
      [
        suggestion.createdAt.epochMilliseconds,
        suggestion.updatedAt.epochMilliseconds,
        events.map((e) => e.at.epochMilliseconds)
      ],
      [MADE, KEPT, [MADE, KEPT]]
    )
    sessionStorage.clear()
  })
})

describe("a reload of Heavy", () => {
  it.effect("plays a saved move on the suggestion it moved, after ids made between actions", () =>
    Effect.gen(function*() {
      const { client } = yield* PreviewApi
      const [account] = yield* client.accounts.list({ query: {} })
      const { suggestion } = yield* client.suggestions.create({
        payload: { account: account!.id, kind: "post", draft: { kind: "post", text: "Shipped the CSV import." } }
      })
      // Ids drawn between saved actions: a new conversation, a reserved upload.
      yield* client.ask.start({ payload: { surface: "web" } })
      yield* client.ask.uploadScreenshot({ payload: { contentType: "image/png", bytes: 1024, sha256: "0".repeat(64) } })
      const second = yield* client.suggestions.create({
        payload: { account: account!.id, kind: "post", draft: { kind: "post", text: "Shipped the PDF export." } }
      })
      yield* client.suggestions.keep({ params: { id: second.suggestion.id } })

      const reloaded = reload()
      const statusOf = (id: string) =>
        reloaded.world.suggestions.find((record) => record.suggestion.id === id)?.suggestion.status
      assert.deepStrictEqual(
        [statusOf(suggestion.id), statusOf(second.suggestion.id)],
        ["proposed", "kept"]
      )
    }).pipe(Effect.provide(PreviewApi.layer("heavy"))))

  it.effect("keeps memory the owner wrote and decided, and tells the app", () =>
    Effect.gen(function*() {
      const { client, store } = yield* PreviewApi
      const changes: Array<LiveEvent | "bounce"> = []
      const stop = store.onLive((event) => changes.push(event))
      const written = yield* client.memory.create({
        payload: { scope: "you", kind: "fact", text: "Ships on Fridays.", source: "owner" }
      })
      const proposed = store.world.memory.find(({ entry }) => entry.status === "proposed")!.entry
      yield* client.memory.accept({ params: { id: proposed.id } })
      yield* client.memory.update({ params: { id: written.id }, payload: { text: "Ships on Thursdays." } })
      stop()

      const reloaded = reload().world.memory
      const entryOf = (id: string) => reloaded.find(({ entry }) => entry.id === id)
      assert.deepStrictEqual(
        [
          entryOf(written.id)?.entry.text,
          entryOf(written.id)?.events.map((event) => event.data.kind),
          entryOf(proposed.id)?.entry.status,
          changes.filter((event) => event !== "bounce" && event._tag === "Changed").length
        ],
        ["Ships on Thursdays.", ["created", "edited"], "active", 3]
      )
    }).pipe(Effect.provide(PreviewApi.layer("heavy"))))

  it.effect("keeps Ask's conversations and the turns in them", () =>
    Effect.gen(function*() {
      const { client, store } = yield* PreviewApi
      const old = (yield* client.ask.conversations({ query: {} })).items.at(-1)
      yield* client.ask.delete({ params: { id: old!.id } })
      const started = yield* client.ask.start({ payload: { surface: "web" } })
      store.set("outOfBudget", true)
      const response = yield* client.ask.run({
        payload: {
          threadId: started.id,
          runId: "run-reload",
          messages: [{ id: "you-run-reload", role: "user", content: "What should I post today?" }],
          tools: [],
          context: []
        }
      })
      yield* Stream.runDrain(response.body)
      store.set("outOfBudget", false)
      const live = yield* client.ask.thread({ params: { id: started.id } })

      const asks = reload().world.asks
      const kept = asks.find((record) => record.conversation.id === started.id)
      assert.deepStrictEqual(
        [
          asks.some((record) => record.conversation.id === old!.id),
          kept?.conversation.title,
          kept?.messages.map((message) => message.id)
        ],
        [false, "What should I post today?", live.messages.map((message) => message.id)]
      )
    }).pipe(Effect.provide(PreviewApi.layer("heavy"))))

  it.effect("keeps devices added, renamed and revoked", () =>
    Effect.gen(function*() {
      const { client } = yield* PreviewApi
      const [first] = yield* client.devices.list()
      const { device } = yield* client.devices.create({ payload: { name: "CLI", scopes: ["read"] } })
      yield* client.devices.rename({ params: { id: device.id }, payload: { name: "Laptop CLI" } })
      yield* client.devices.revoke({ params: { id: first!.id } })

      const devices = reload().world.devices.filter((each) => each.revokedAt === null)
      assert.deepStrictEqual(
        [devices.some((each) => each.id === first!.id), devices.find((each) => each.id === device.id)?.name],
        [false, "Laptop CLI"]
      )
    }).pipe(Effect.provide(PreviewApi.layer("heavy"))))
})
