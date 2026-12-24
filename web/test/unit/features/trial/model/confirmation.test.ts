import { assert, describe, it } from "@effect/vitest"

import { confirmed } from "../../../../../src/features/trial/model/confirmation.ts"

const draft = {
  id: "7d1f5c3e-8a4b-4c2d-9e6f-1a2b3c4d5e6f",
  account: "grove",
  text: "Gather the seeds.",
  scheduledAt: 1800000000000
} as const
const next = {
  id: "2b4c6d8e-1f3a-4b5c-8d7e-9f0a1b2c3d4e",
  revision: 4,
  writable: true,
  expires: 1800300000000,
  drafts: [draft]
}
const save = { action: "save", draft } as const
const remove = { action: "remove", id: draft.id } as const

describe("confirmed", () => {
  it.each(
    [
      ["a save, no newer revision", next, 4, save, false],
      [
        "a save, a newer revision with other text",
        { ...next, drafts: [{ ...draft, text: "Edited elsewhere." }] },
        3,
        save,
        false
      ],
      [
        "a save, a newer revision with another time",
        { ...next, drafts: [{ ...draft, scheduledAt: null }] },
        3,
        save,
        false
      ],
      ["a save, a newer revision with what was sent", next, 3, save, true],
      ["a removal, the draft still there", next, 3, remove, false],
      ["a removal, the draft gone", { ...next, drafts: [] }, 3, remove, true]
    ] as const
  )("%s: %s", (_, workspace, revision, change, expected) => {
    assert.strictEqual(confirmed(workspace, revision, change), expected)
  })
})
