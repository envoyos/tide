import { Handle } from "@envoyos/tide-domain/accounts/Account"
import { AccountId, SuggestionId, type UserId } from "@envoyos/tide-domain/Ids"
import { expiryOf } from "@envoyos/tide-domain/suggestions/Kinds"
import { type DateTime, Effect } from "effect"
import { typeid } from "typeid-js"

import type { Transaction } from "../../platform/db/Database.ts"
import { accounts } from "../accounts/tables.ts"
import { record } from "../suggestions/SuggestionMoves.ts"
import { suggestions } from "../suggestions/tables.ts"

const drafts = [
  { kind: "post", text: "An hour before sunrise the harbor is quiet enough to hear the ropes tap against the masts." },
  { kind: "post", text: "Which would you pack for a week at sea, a camera or a sketchbook?" },
  {
    kind: "thread",
    parts: [
      { text: "Two things I learned on my first night sail." },
      { text: "Keep a red light near the chart table. Your eyes will thank you when you step back on deck." },
      { text: "Make the tea before the first watch. Nobody wants to find the kettle in the dark." }
    ]
  }
] as const

/** @internal Local examples share the transaction that creates the owner. No reminders or outbound jobs. */
export const sampleAccount = Effect.fnUntraced(function*(tx: Transaction, owner: UserId, now: DateTime.Utc) {
  const userId = owner
  const accountId = AccountId.make(typeid("account").toString())
  const origin = { kind: "server", reason: "Local sample" } as const

  yield* tx.insert(accounts).values({
    userId,
    id: accountId,
    handle: Handle.make("tide_sample"),
    colour: "#6461e8",
    createdAt: now
  })

  for (const draft of drafts) {
    const id = SuggestionId.make(typeid("suggestion").toString())
    yield* tx.insert(suggestions).values({
      userId,
      accountId,
      id,
      kind: draft.kind,
      draft,
      origin,
      priority: "today",
      status: "kept",
      expiresAt: expiryOf(draft.kind, now, null),
      createdAt: now,
      updatedAt: now
    })
    yield* record(tx, owner, id, origin, { kind: "created", draft }, now)
    yield* record(tx, owner, id, origin, { kind: "kept" }, now)
  }
})
