import { assert, describe, it } from "@effect/vitest"
import { ACTIONS } from "../../../src/preview/actions.ts"
import { PreviewStore } from "../../../src/preview/store.ts"
import { moveSuggestion } from "../../../src/preview/world/moves.ts"
import { arriveSuggestion } from "../../../src/preview/world/toggles.ts"

const NOW = Date.UTC(2026, 11, 8, 12)
const MADE = NOW - 3 * 3_600_000
const KEPT = NOW - 2 * 3_600_000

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
