import { assert, describe, it } from "@effect/vitest"
import { AngleId, MemoryProposalEvent } from "@envoyos/tide-domain/ask/Angles"
import { Message, resultJson, type ToolResultPart } from "@envoyos/tide-domain/ask/Conversation"
import { MessageId, XPostId } from "@envoyos/tide-domain/Ids"
import { PostDetail, Thread } from "@envoyos/tide-domain/library/PostCard"
import type * as AgUiSchema from "effect/ai/AgUiSchema"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"
import { SAMPLE_POST } from "../../../../../src/components/skeletonSamples.ts"
import { applyEvent, emptyTurn, toolWords, turnsOf } from "../../../../../src/features/ask/model/thread.ts"
import { memoryOf } from "../../../../fixtures/Memory.ts"

const TURN = "message_01jf8zq3m27ab8c4d5e6f7g8h2"
const AT = DateTime.makeUnsafe("2026-12-11T12:00:00Z")
const ANGLES = [
  {
    id: AngleId.make("call_1:0"),
    kind: "reply",
    text: "Same here: the boring fix moved the number.",
    why: "Agrees, then adds"
  },
  { id: AngleId.make("call_1:1"), kind: "quote", text: "The part people skip.", why: "Names the point" }
] as const
const PROPOSAL = memoryOf(1, { status: "proposed", text: "Cap is my co-founder." })
const ENCODED_PROPOSAL = Schema.encodeSync(Schema.toCodecJson(MemoryProposalEvent))({ entry: PROPOSAL })
// The post read with its thread of 12 replies, as stored and as the run streamed it.
const READ: ToolResultPart = {
  type: "toolResult",
  id: "call_0",
  name: "tide_posts_get",
  result: [{
    post: new PostDetail({ card: SAMPLE_POST, metrics: [], sightings: [], states: [], growth: null }),
    thread: new Thread({
      conversationId: SAMPLE_POST.post.id,
      posts: Array.from({ length: 13 }, () => SAMPLE_POST),
      participants: [],
      accounts: []
    }),
    story: null,
    memory: []
  }],
  isFailure: false
}
const THREAD_RESULT = JSON.stringify(resultJson(READ))

const STREAM: ReadonlyArray<AgUiSchema.Event> = [
  { type: "TOOL_CALL_START", toolCallId: "call_0", toolCallName: "tide_posts_get" },
  { type: "TOOL_CALL_ARGS", toolCallId: "call_0", delta: "{\"posts\":[\"1\"],\"thread\":true}" },
  { type: "TOOL_CALL_END", toolCallId: "call_0" },
  { type: "TOOL_CALL_RESULT", messageId: "m", toolCallId: "call_0", content: THREAD_RESULT },
  { type: "TOOL_CALL_START", toolCallId: "call_1", toolCallName: "angles_show" },
  { type: "TOOL_CALL_END", toolCallId: "call_1" },
  { type: "TOOL_CALL_RESULT", messageId: "m", toolCallId: "call_1", content: "{\"shown\":2}" },
  { type: "CUSTOM", name: "tide.angles", value: { toolCallId: "call_1", angles: ANGLES } },
  { type: "TEXT_MESSAGE_START", messageId: "t1" },
  { type: "TEXT_MESSAGE_CONTENT", messageId: "t1", delta: "Two ways in." },
  { type: "TEXT_MESSAGE_END", messageId: "t1" },
  { type: "CUSTOM", name: "tide.memoryProposal", value: ENCODED_PROPOSAL },
  { type: "RUN_FINISHED", threadId: "c", runId: "r" }
]

const STORED = [
  new Message({
    id: MessageId.make(TURN),
    role: "assistant",
    parts: [
      { type: "toolCall", id: "call_0", name: "tide_posts_get", params: { posts: [XPostId.make("1")], thread: true } },
      READ,
      {
        type: "toolCall",
        id: "call_1",
        name: "angles_show",
        params: { angles: ANGLES.map(({ id: _, ...angle }) => angle) }
      },
      { type: "toolResult", id: "call_1", name: "angles_show", result: { shown: 2 }, isFailure: false },
      { type: "angles", toolCallId: "call_1", angles: ANGLES }
    ],
    model: "claude-sonnet-5-5",
    untrusted: true,
    interrupted: false,
    createdAt: AT
  }),
  new Message({
    id: MessageId.make("message_01jf8zq3m27ab8c4d5e6f7g8h3"),
    role: "assistant",
    parts: [{ type: "text", text: "Two ways in." }, { type: "memoryProposal", entry: PROPOSAL }],
    model: "claude-sonnet-5-5",
    untrusted: true,
    interrupted: false,
    createdAt: AT
  })
]

describe("applyEvent", () => {
  it("folds streamed text into one turn", () => {
    const events: ReadonlyArray<AgUiSchema.Event> = [
      { type: "TEXT_MESSAGE_START", messageId: "t1" },
      { type: "TEXT_MESSAGE_CONTENT", messageId: "t1", delta: "Two " },
      { type: "TEXT_MESSAGE_CONTENT", messageId: "t1", delta: "angles." },
      { type: "TEXT_MESSAGE_END", messageId: "t1" },
      { type: "TEXT_MESSAGE_START", messageId: "t2" },
      { type: "TEXT_MESSAGE_CONTENT", messageId: "t2", delta: "Pick one." },
      { type: "RUN_FINISHED", threadId: "c", runId: "r" }
    ]
    const turn = events.reduce(applyEvent, emptyTurn("turn"))
    assert.deepStrictEqual(turn, {
      _tag: "Tide",
      id: "turn",
      blocks: [{ _tag: "Text", id: "turn:0", text: "Two angles.\n\nPick one." }],
      status: "done",
      error: null
    })
  })

  it("adds angle cards from the angles event", () => {
    const turn = applyEvent(emptyTurn("turn"), STREAM[7]!)
    assert.deepStrictEqual(turn.blocks, [{ _tag: "Angles", id: "angles:call_1", angles: ANGLES }])
  })

  it("adds a save-this card from the memory event", () => {
    const turn = applyEvent(emptyTurn("turn"), STREAM[11]!)
    assert.deepStrictEqual(turn.blocks, [{ _tag: "Proposal", id: `memory:${PROPOSAL.id}`, entry: PROPOSAL }])
  })
})

describe("turnsOf", () => {
  it("marks a turn cut off as interrupted", () => {
    const turns = turnsOf([
      new Message({ ...STORED[1]!, parts: [{ type: "text", text: "Two ways" }], interrupted: true })
    ])
    assert.deepStrictEqual(turns.map((turn) => turn._tag === "Tide" ? turn.status : turn._tag), ["interrupted"])
  })

  it("builds the same view from the stored thread as from the stream", () => {
    const streamed = STREAM.reduce(applyEvent, emptyTurn(TURN))
    assert.deepStrictEqual(turnsOf(STORED), [streamed])
  })
})

describe("toolWords", () => {
  const handleOf = (account: string) => account === "account_01jf8zq3m27ab8c4d5e6f7g8h1" ? "@sample123" : `@${account}`

  it.each([
    [
      "the post and its replies",
      { name: "tide_posts_get", params: { posts: ["1"], thread: true }, result: JSON.parse(THREAD_RESULT) },
      "Read the post and 12 replies"
    ],
    [
      "memory for an account by its id",
      { name: "tide_memory_list", params: { account: "account_01jf8zq3m27ab8c4d5e6f7g8h1" }, result: [] },
      "Read your memory for @sample123"
    ],
    ["a tool it has no words for", { name: "tide_media_confirm", params: {}, result: null }, "Used tide_media_confirm"]
  ])("summarises tool calls in words: %s", (_, call, expected) => {
    assert.strictEqual(toolWords({ id: "call", state: "done", ...call }, handleOf), expected)
  })
})
