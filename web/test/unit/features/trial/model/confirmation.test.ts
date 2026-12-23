import { assert, it } from "@effect/vitest"

import { confirmed } from "../../../../../src/features/trial/model/confirmation.ts"

it("keeps a trial edit until a newer revision contains the submitted text and calendar time", () => {
  const draft = {
    id: crypto.randomUUID(),
    account: "grove",
    text: "Gather the seeds.",
    scheduledAt: 1800000000000
  } as const
  const save = { action: "save", draft } as const
  const next = { id: crypto.randomUUID(), revision: 4, writable: true, expires: 1800300000000, drafts: [draft] }

  assert.isFalse(confirmed(next, 4, save))
  assert.isFalse(confirmed({ ...next, drafts: [{ ...draft, text: "Edited elsewhere." }] }, 3, save))
  assert.isFalse(confirmed({ ...next, drafts: [{ ...draft, scheduledAt: null }] }, 3, save))
  assert.isTrue(confirmed(next, 3, save))

  const remove = { action: "remove", id: draft.id } as const
  assert.isFalse(confirmed(next, 3, remove))
  assert.isTrue(confirmed({ ...next, drafts: [] }, 3, remove))
})
