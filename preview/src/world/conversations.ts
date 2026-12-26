/**
 * Ask's conversations in the preview: a new one, the owner's messages, and Heavy's past ones.
 * @stability unstable
 * @since 0.1.0
 */
import { Conversation, Message, type Subject } from "@envoyos/tide-domain/ask/Conversation"
import type { AccountId, ConversationId, MessageId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"

import { cannedTurn } from "./asks.ts"
import { previewId } from "./ids.ts"
import { nextNumber } from "./sequence.ts"
import type { AskRecord, World } from "./World.ts"

const HOUR = 3_600_000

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
