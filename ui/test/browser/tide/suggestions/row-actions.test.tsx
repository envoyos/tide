import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import type { SuggestionStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { RowActions } from "../../../../src/tide/suggestions/row-actions.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(unmountAll)

const HANDLERS = {
  onKeep: vi.fn(),
  onSchedule: vi.fn(),
  onUnschedule: vi.fn(),
  onPosted: vi.fn(),
  onEdit: vi.fn(),
  onNote: vi.fn(),
  onReview: vi.fn(),
  onSkip: vi.fn()
}

/** The menu's items, in order, once ⋯ opens it. */
const itemsOf = async (status: SuggestionStatus, withdrawn?: { readonly why: string }) => {
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () =>
    root.render(
      <RowActions text="Typed errors." href="https://x.com" status={status} withdrawn={withdrawn} {...HANDLERS} />
    )
  )
  await userEvent.click(host.querySelector<HTMLElement>("[aria-label='More actions']")!)
  return [...document.querySelectorAll("[role=menuitem]")].map((element) => element.textContent?.trim())
}

describe("RowActions", () => {
  it.each<[string, SuggestionStatus, { readonly why: string } | undefined, ReadonlyArray<string>]>([
    ["a proposed suggestion offers every move", "proposed", undefined, [
      "Open in X",
      "Schedule…",
      "Keep for later",
      "I posted it",
      "Edit",
      "Note for your agent",
      "Share for review…",
      "Copy text",
      "Skip…"
    ]],
    ["a kept suggestion offers no Keep", "kept", undefined, [
      "Open in X",
      "Schedule…",
      "I posted it",
      "Edit",
      "Note for your agent",
      "Share for review…",
      "Copy text",
      "Skip…"
    ]],
    ["a scheduled suggestion offers Unschedule, not Schedule", "scheduled", undefined, [
      "Open in X",
      "Unschedule",
      "I posted it",
      "Edit",
      "Note for your agent",
      "Share for review…",
      "Copy text",
      "Skip…"
    ]],
    ["a withdrawn suggestion shows why and no moves", "withdrawn", { why: "the post was deleted" }, [
      "Withdrawn: the post was deleted",
      "Open in X",
      "Copy text"
    ]]
  ])("%s", async (_name, status, withdrawn, items) => {
    assert.deepStrictEqual(await itemsOf(status, withdrawn), items)
  })
})
