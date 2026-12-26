/**
 * Ask tide in the preview: the canned turn every message gets (tools read, angles, a few words, and every other turn a
 * "Save this?"), as AG-UI events and as the messages stored for it, from the same data so a reload reads the same; and
 * Heavy's past conversations.
 * @stability unstable
 * @since 0.0.1
 */
import {
  type Angle,
  AngleId,
  ANGLES_EVENT,
  AnglesEvent,
  MEMORY_EVENT,
  MemoryProposalEvent
} from "@envoyos/tide-domain/ask/Angles"
import {
  Conversation,
  Message,
  type MessagePart,
  paramsJson,
  resultJson,
  type Subject,
  type ToolCallPart,
  type ToolResultPart
} from "@envoyos/tide-domain/ask/Conversation"
import type { AccountId, ConversationId, MemoryEventId, MemoryId, MessageId } from "@envoyos/tide-domain/Ids"
import { PostDetail, Thread } from "@envoyos/tide-domain/library/PostCard"
import { MemoryEvent } from "@envoyos/tide-domain/memory/Events"
import { MemoryEntry } from "@envoyos/tide-domain/memory/Memory"
import type * as AgUiSchema from "effect/ai/AgUiSchema"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"

import { replyFor, VOICE } from "./editorial.ts"
import { previewId } from "./ids.ts"
import { nextNumber } from "./sequence.ts"
import type { AskRecord, World } from "./World.ts"

/**
 * The model Ask's made-up turns are written by.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ASK_MODEL = "claude-sonnet-5-5"

const HOUR = 3_600_000

/**
 * What Ask answers in words alone, with no model call: the budget spent, the models off, or a failure.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const CANNED_WORDS = {
  overBudget: "Today’s AI budget is spent. It resets at midnight UTC.",
  off: "To use Ask, open Settings → AI usage and set up Drafting.",
  failed: "Ask tide couldn't finish this answer. Try again in a moment."
} as const

const encodeAngles = Schema.encodeSync(Schema.toCodecJson(AnglesEvent))
const encodeProposal = Schema.encodeSync(Schema.toCodecJson(MemoryProposalEvent))

/**
 * A turn as the server would stream it and as it would store it afterwards.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface CannedTurn {
  readonly events: ReadonlyArray<AgUiSchema.Event>
  /** The assistant's messages, one per model round. */
  readonly messages: ReadonlyArray<Message>
  /** A memory proposed in the turn, for the world's memory. */
  readonly proposal: MemoryEntry | null
}

const textEvents = (messageId: string, text: string): ReadonlyArray<AgUiSchema.Event> => [
  { type: "TEXT_MESSAGE_START", messageId, role: "assistant" },
  // A few words at a time, as a model streams.
  ...(text.match(/\S+\s*/g) ?? []).map((delta): AgUiSchema.Event => ({
    type: "TEXT_MESSAGE_CONTENT",
    messageId,
    delta
  })),
  { type: "TEXT_MESSAGE_END", messageId }
]

const callEvents = (call: ToolCallPart, result: ToolResultPart): ReadonlyArray<AgUiSchema.Event> => [
  { type: "TOOL_CALL_START", toolCallId: call.id, toolCallName: call.name },
  { type: "TOOL_CALL_ARGS", toolCallId: call.id, delta: JSON.stringify(paramsJson(call)) },
  { type: "TOOL_CALL_END", toolCallId: call.id },
  {
    type: "TOOL_CALL_RESULT",
    messageId: `${call.id}:result`,
    toolCallId: call.id,
    content: JSON.stringify(resultJson(result)),
    role: "tool"
  }
]

const message = (world: World, parts: ReadonlyArray<MessagePart>, at: number, untrusted: boolean) =>
  new Message({
    id: previewId("message", nextNumber(world)) as MessageId,
    role: "assistant",
    parts,
    model: ASK_MODEL,
    untrusted,
    interrupted: false,
    createdAt: DateTime.makeUnsafe(at)
  })

/** A memory Ask proposes, waiting for the owner. */
const proposalOf = (world: World, conversation: Conversation, at: number): MemoryEntry => {
  const madeAt = DateTime.makeUnsafe(at)
  return new MemoryEntry({
    id: previewId("memory", nextNumber(world)) as MemoryId,
    scope: conversation.accountId === null ? "you" : "account",
    accountId: conversation.accountId,
    xUserId: null,
    postId: null,
    kind: "preference",
    field: null,
    text: "Keep replies to one specific follow-up question.",
    data: null,
    status: "proposed",
    source: "agent",
    evidence: [{ type: "event", quote: "What would you ask the author?" }],
    confidence: 0.6,
    seenCount: 1,
    author: { kind: "ask", conversationId: conversation.id, model: ASK_MODEL },
    supersedes: null,
    retireProposal: null,
    expiresAt: null,
    createdAt: madeAt,
    updatedAt: madeAt,
    decidedAt: null
  })
}

/**
 * Answers one message in `record`: reads the post (when it's about one), reads what tide knows, shows angles, says a
 * line, and on every second turn proposes a memory. `runId` names its events and messages; the messages and memory take
 * new ids from the world's counter.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const cannedTurn = (world: World, record: AskRecord, runId: string, at: number): CannedTurn => {
  const { conversation } = record
  const postId = conversation.subject?._tag === "Post" ? conversation.subject.postId : null
  const replies = postId === null ? 0 : Math.min(10, world.posts.get(postId)?.card.post.counts.replies ?? 0)
  const turns = record.messages.filter((each) => each.role === "user").length

  const read = `${runId}:call-0`
  const context = `${runId}:call-1`
  const show = `${runId}:call-2`

  const account = conversation.accountId ?? world.accounts[0]?.account.id ?? null
  const voice = VOICE
  const source = postId === null ? undefined : world.posts.get(postId)?.card
  const reply = replyFor(source?.post.text ?? "")

  const prompt =
    record.messages.findLast((message) => message.role === "user")?.parts.find((part) => part.type === "text")?.text ??
      ""
  const short = /short|brief|one line/i.test(prompt)

  const question = reply.angle.split(/(?<=[.!])\s+/).at(-1)!
  const quote = question === reply.angle ? `curious how other people approach this. ${question}` : question
  const postIndex = 1 + turns % (voice.posts.length - 1)

  const choices: ReadonlyArray<Omit<Angle, "id">> = source ?
    [
      { kind: "reply", text: short ? question : reply.angle, why: reply.why },
      { kind: "quote", text: quote, why: "Invite your followers to weigh in on the same question." }
    ] :
    [
      { kind: "post", text: voice.posts[postIndex]!, why: voice.reasons[postIndex]! },
      { kind: "post", text: voice.posts[0]!, why: voice.reasons[0]! },
      { kind: "thread", text: voice.title, parts: voice.parts, why: voice.why }
    ]

  const answer = source
    ? short
      ? question
      : /quote/i.test(prompt)
      ? "Keep the original post visible and add one question for your followers. " + reply.why
      : reply.why
    : voice.brief

  const angles = choices.map((angle, index) => ({ ...angle, id: AngleId.make(`${show}:${index}`) }))
  const proposal = turns % 2 === 1 ? proposalOf(world, conversation, at) : null

  // Each tool's call and what it returned, as the server would have them: the post Ask read with its replies, what
  // tide knows about the account, and the angles it showed.
  const calls: ReadonlyArray<readonly [ToolCallPart, ToolResultPart]> = [
    ...(postId === null || source === undefined ? [] : [
      [
        { type: "toolCall", id: read, name: "tide_posts_get", params: { posts: [postId], thread: true } },
        {
          type: "toolResult",
          id: read,
          name: "tide_posts_get",
          result: [{
            post: new PostDetail({ card: source, metrics: [], sightings: [], states: [], growth: null }),
            thread: new Thread({
              conversationId: source.post.conversationId ?? postId,
              posts: Array.from({ length: replies + 1 }, () => source),
              participants: [],
              accounts: []
            }),
            story: null,
            memory: []
          }],
          isFailure: false
        }
      ] as const
    ]),
    ...(account === null ? [] : [
      [
        { type: "toolCall", id: context, name: "tide_context_get", params: { account } },
        { type: "toolResult", id: context, name: "tide_context_get", result: voice.brief, isFailure: false }
      ] as const
    ]),
    [
      { type: "toolCall", id: show, name: "angles_show", params: { angles: choices } },
      { type: "toolResult", id: show, name: "angles_show", result: { shown: angles.length }, isFailure: false }
    ]
  ]

  const events: Array<AgUiSchema.Event> = [
    { type: "RUN_STARTED", threadId: conversation.id, runId },
    ...calls.flatMap(([call, result]) => callEvents(call, result)),
    { type: "CUSTOM", name: ANGLES_EVENT, value: encodeAngles({ toolCallId: show, angles }) },
    ...textEvents(`${runId}:text`, answer),
    ...(proposal === null
      ? []
      : [{ type: "CUSTOM", name: MEMORY_EVENT, value: encodeProposal({ entry: proposal }) } as const]),
    { type: "RUN_FINISHED", threadId: conversation.id, runId }
  ]

  const untrusted = postId !== null
  const messages = [
    message(
      world,
      [
        ...calls.flat(),
        { type: "angles", toolCallId: show, angles }
      ],
      at,
      untrusted
    ),
    message(
      world,
      [
        { type: "text", text: answer },
        ...(proposal === null ? [] : [{ type: "memoryProposal", entry: proposal } as const])
      ],
      at,
      untrusted
    )
  ]

  return { events, messages, proposal }
}

/**
 * Builds a turn that answers in words alone: the budget spent, the models off.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const wordsTurn = (
  world: World,
  conversationId: string,
  runId: string,
  text: string,
  at: number
): CannedTurn => ({
  events: [
    { type: "RUN_STARTED", threadId: conversationId, runId },
    ...textEvents(`${runId}:text`, text),
    { type: "RUN_FINISHED", threadId: conversationId, runId }
  ],
  messages: [message(world, [{ type: "text", text }], at, false)],
  proposal: null
})

/**
 * Builds a turn that fails part way: a few words, then the run's error.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const failedTurn = (world: World, conversationId: string, runId: string, at: number): CannedTurn => ({
  events: [
    { type: "RUN_STARTED", threadId: conversationId, runId },
    ...textEvents(`${runId}:text`, "Reading the post"),
    { type: "RUN_ERROR", message: CANNED_WORDS.failed }
  ],
  messages: [
    message(
      world,
      [
        { type: "text", text: "Reading the post" },
        { type: "error", message: CANNED_WORDS.failed }
      ],
      at,
      false
    )
  ],
  proposal: null
})

/**
 * Builds the owner's message, as stored, with a new id from the world's counter.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const yourMessage = (world: World, text: string, at: number): Message =>
  new Message({
    id: previewId("message", nextNumber(world)) as MessageId,
    role: "user",
    parts: [{ type: "text", text }],
    model: null,
    untrusted: false,
    interrupted: false,
    createdAt: DateTime.makeUnsafe(at)
  })

/**
 * Builds a new conversation on the web, as `POST /ask/conversations` makes it: untitled, with no messages yet.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const newConversation = (
  world: World,
  input: {
    readonly account: AccountId | null
    readonly subject: Subject | null
    readonly intent?: "repurpose" | null
  },
  at: number
): AskRecord => ({
  conversation: new Conversation({
    id: previewId("conversation", nextNumber(world)) as ConversationId,
    surface: "web",
    accountId: input.account,
    subject: input.subject,
    intent: input.intent ?? null,
    title: null,
    createdAt: DateTime.makeUnsafe(at),
    updatedAt: DateTime.makeUnsafe(at)
  }),
  messages: []
})

const TITLES = [
  "What would you ask the author?",
  "Give me a short reply to this.",
  "How would you quote this post?"
]

/**
 * Builds Heavy's past conversations, newest first: three about posts in the first account's feed, a day apart. None
 * when Heavy has no account.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const heavyAsks = (world: World): Array<AskRecord> => {
  const account = world.accounts[0]?.account.id
  if (account === undefined) return []

  const posts = (world.feeds.get(account) ?? []).slice(0, TITLES.length)

  return posts.map((postId, index) => {
    const at = world.now - (index * 24 + 3) * HOUR
    const record = newConversation(world, { account, subject: { _tag: "Post", postId } }, at)
    const asked = TITLES[index]!

    record.messages.push(yourMessage(world, asked, at))
    const turn = cannedTurn(world, record, previewId("run", nextNumber(world)), at + 20_000)
    record.messages.push(...turn.messages)
    record.conversation = new Conversation({ ...record.conversation, title: TITLES[index]! })

    return record
  })
}

/**
 * Adds a memory Ask proposed to the world's memory, with its creation in its history, so accepting it works.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const addProposal = (world: World, entry: MemoryEntry) => {
  world.memory.unshift({
    entry,
    events: [
      new MemoryEvent({
        id: previewId("mevent", nextNumber(world)) as MemoryEventId,
        memoryId: entry.id,
        at: entry.createdAt,
        by: entry.author,
        data: { kind: "created", status: "proposed" }
      })
    ]
  })
}
