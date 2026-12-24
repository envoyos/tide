import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import type { SuggestionStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { SuggestionRow } from "../../../../src/tide/suggestions/suggestion-row.tsx"
import { ACCOUNT, postCardOf, suggestionOf } from "../../../fixtures/suggestions.ts"
import "../../kit.css"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const NO_ACTIONS = {}

const render = async (suggestion: Suggestion, target: PostCard | null = null, actions = NO_ACTIONS) => {
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () =>
    root.render(<SuggestionRow suggestion={suggestion} account={ACCOUNT} target={target} actions={actions} />)
  )
  return host.querySelector("[data-slot=suggestion-row]")!.textContent ?? ""
}

const MOVES = {
  onKeep: vi.fn(),
  onSchedule: vi.fn(),
  onUnschedule: vi.fn(),
  onPosted: vi.fn(),
  onEdit: vi.fn(),
  onNote: vi.fn(),
  onSkip: vi.fn()
}

/** The buttons a row shows on its face, past its ⋯ menu. */
const shownMoves = () =>
  [...document.querySelectorAll<HTMLElement>("[data-slot=suggestion-row] button")]
    .filter((button) => button.checkVisibility() && button.getAttribute("aria-label") !== "More actions")
    .map((button) => button.textContent?.trim())

const movesOf = async (status: SuggestionStatus) => {
  await render(suggestionOf({ status }), null, MOVES)
  const moves = shownMoves()
  await unmountAll()
  return moves
}

describe("SuggestionRow", () => {
  it("shows the moves its status allows on its face", async () => {
    assert.deepStrictEqual(
      [await movesOf("proposed"), await movesOf("kept"), await movesOf("scheduled"), await movesOf("posted")],
      [
        ["Edit", "Keep", "Schedule", "Skip"],
        ["Edit", "Schedule", "Skip"],
        ["Edit", "Unschedule", "Skip"],
        []
      ]
    )
  })

  it("a move on its face acts on the row", async () => {
    const onKeep = vi.fn()
    await render(suggestionOf({}), null, { ...MOVES, onKeep })

    await userEvent.click(document.querySelector<HTMLElement>("[data-slot=suggestion-row] button[data-move=keep]")!)

    assert.strictEqual(onKeep.mock.calls.length, 1)
  })

  it("marks the row the keys select with a tint", async () => {
    await render(suggestionOf({}), null, MOVES)
    const row = document.querySelector<HTMLElement>("[data-slot=suggestion-row]")!
    const resting = getComputedStyle(row).backgroundColor

    // As a list's J does: a key press, then focus on the row.
    await userEvent.keyboard("j")
    row.focus()

    assert.notStrictEqual(getComputedStyle(row).backgroundColor, resting)
  })

  it("shows the reason once between the source post and reply idea", async () => {
    const text = await render(
      suggestionOf({
        kind: "reply",
        why: "Compare failures.",
        draft: { kind: "reply", angle: "Ask what broke first." },
        targetPostId: null
      }),
      postCardOf("101", "Retries hid our bugs for a year.")
    )

    assert.deepStrictEqual(
      text.match(/Retries hid our bugs for a year\.|Compare failures\.|Angle|Ask what broke first\./g),
      [
        "Retries hid our bugs for a year.",
        "Compare failures.",
        "Ask what broke first."
      ]
    )
  })

  it("draws a thread's parts on the rail, folded past two", async () => {
    const text = await render(suggestionOf({
      kind: "thread",
      draft: { kind: "thread", parts: [{ text: "One." }, { text: "Two." }, { text: "Three." }] }
    }))

    assert.deepStrictEqual(
      [text.includes("One."), text.includes("Two."), text.includes("Three."), text.includes("Show 1 more post")],
      [true, true, false, true]
    )
  })

  it("draws a video idea's hook and numbered beats", async () => {
    await render(suggestionOf({
      kind: "videoIdea",
      draft: { kind: "videoIdea", hook: "Retries lie.", beats: ["Show the log", "Show the fix"] }
    }))

    assert.deepStrictEqual(
      [...document.querySelectorAll("[data-slot=suggestion-row] ol li")].map((item) => item.textContent),
      ["Show the log", "Show the fix"]
    )
  })

  it("draws a visual's brief and caption", async () => {
    const text = await render(suggestionOf({
      kind: "visual",
      draft: { kind: "visual", brief: "A bar chart of retries", caption: "Fewer retries." }
    }))

    assert.deepStrictEqual([text.includes("A bar chart of retries"), text.includes("Fewer retries.")], [true, true])
  })

  it("draws an article's title and headings", async () => {
    await render(suggestionOf({
      kind: "article",
      draft: { kind: "article", title: "Typed errors", parts: [{ heading: "Why", text: "Because." }] }
    }))

    assert.deepStrictEqual(
      [...document.querySelectorAll("[data-slot=suggestion-row] p, [data-slot=suggestion-row] h4")]
        .map((element) => element.textContent)
        .filter((words) => words === "Typed errors" || words === "Why"),
      ["Typed errors", "Why"]
    )
  })
})
