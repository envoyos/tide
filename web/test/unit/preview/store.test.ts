import { assert, describe, it, layer } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { ACTIONS } from "../../../src/preview/actions.ts"
import { PreviewStore } from "../../../src/preview/store.ts"
import { moveSuggestion } from "../../../src/preview/world/moves.ts"
import { arriveSuggestion } from "../../../src/preview/world/toggles.ts"
import { PreviewApi } from "../../utils/PreviewApi.ts"

const NOW = Date.UTC(2026, 11, 8, 12)
const MADE = NOW - 3 * 3_600_000
const KEPT = NOW - 2 * 3_600_000

/** The tab reloaded: a new store plays what the last one saved. */
const reload = () => new PreviewStore("heavy", ACTIONS, Date.now(), "Europe/London")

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

layer(PreviewApi.layer("heavy"))("a reload of Heavy", (it) => {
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
    }))
})
