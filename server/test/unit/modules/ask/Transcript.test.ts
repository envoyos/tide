import { assert, it } from "@effect/vitest"
import { Message, ToolCallPart, ToolResultPart } from "@envoyos/tide-domain/ask/Conversation"
import type { MessageId } from "@envoyos/tide-domain/Ids"
import { MemoryEntry } from "@envoyos/tide-domain/memory/Memory"
import * as Response from "effect/ai/Response"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"

import { ownerFact } from "../../../../../domain/test/fixtures/Memory.ts"
import { AskToolkit } from "../../../../src/modules/ask/AskTools.ts"
import { promptOf, storedParts } from "../../../../src/modules/ask/Transcript.ts"

const call = (id: string, params: unknown, name = "angles_show") =>
  Response.makePart("tool-call", { id, name, params, providerExecuted: false })
const result = (id: string, isFailure: boolean, encodedResult: unknown, name = "angles_show") =>
  Response.makePart("tool-result", {
    id,
    name,
    isFailure,
    result: encodedResult,
    encodedResult,
    preliminary: false,
    providerExecuted: false
  })

it("stores each tool call and result typed by its tool, and drops a pair whose values don't fit the tool", () => {
  const angle = { kind: "reply", text: "Retries hide outages.", why: "It names the cost." } as const
  const interrupted = { type: "execution-interrupted", reason: "The response finished with reason \"length\"" }

  assert.deepStrictEqual(
    storedParts([
      call("shown", { angles: [angle] }),
      result("shown", false, { shown: 1 }),
      call("broken", { angles: "one" }),
      result("broken", true, interrupted),
      call("unanswered", { angles: [angle] })
    ]),
    [
      { type: "toolCall", id: "shown", name: "angles_show", params: { angles: [angle] } },
      { type: "toolResult", id: "shown", name: "angles_show", result: { shown: 1 }, isFailure: false }
    ]
  )
})

it("types the calls and results of every tool Ask has", () => {
  const tools = Object.keys(AskToolkit.tools).sort()

  assert.deepStrictEqual(ToolCallPart.members.map((member) => member.fields.name.literal).sort(), tools)
  assert.deepStrictEqual(
    [...new Set(ToolResultPart.members.flatMap((member) => member.members.map((each) => each.fields.name.literal)))]
      .sort(),
    tools
  )
})

it("keeps a tool's values decoded, and gives the model back the JSON the round exchanged", () => {
  const params = {
    scope: "you",
    kind: "fact",
    text: "I work at Namespace.",
    source: "chat",
    quote: "I work at Namespace."
  }
  const written = Schema.encodeSync(Schema.toCodecJson(MemoryEntry))(ownerFact())
  const parts = storedParts([
    call("write", params, "tide_memory_write"),
    result("write", false, written, "tide_memory_write")
  ])
  const message = new Message({
    id: "message_01jf8zq3m27ab8c4d5e6f7g8h1" as MessageId,
    role: "assistant",
    parts,
    model: "claude-sonnet-5-5",
    untrusted: false,
    interrupted: false,
    createdAt: DateTime.makeUnsafe("2026-12-01T09:00:00Z")
  })

  const [asked, answered] = promptOf([message]).content
  const sent = asked?.role === "assistant" ? asked.content[0] : undefined
  const returned = answered?.role === "tool" ? answered.content[0] : undefined

  assert.instanceOf(parts[1]?.type === "toolResult" ? parts[1].result : null, MemoryEntry)
  assert.deepStrictEqual(
    [sent?.type === "tool-call" ? sent.params : null, returned?.type === "tool-result" ? returned.result : null],
    [params, written]
  )
})
