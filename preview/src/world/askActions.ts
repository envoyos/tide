/**
 * What the owner does in Ask tide, as saved actions so a reload keeps it: a conversation started or deleted, and each
 * turn in three steps as the server stores it: the owner's message and the turn it gets, the memory the turn proposed,
 * and the turn's messages once it ended (its first round marked interrupted when it was cut off).
 * @stability unstable
 * @since 0.0.1
 */
import type { Subject } from "@envoyos/tide-domain/ask/Conversation"
import { Conversation, Message } from "@envoyos/tide-domain/ask/Conversation"
import { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"

import { actionTime, defineAction } from "../store.ts"
import { addProposal, CANNED_WORDS, type CannedTurn, cannedTurn, failedTurn, wordsTurn } from "./asks.ts"
import { newConversation, yourMessage } from "./conversations.ts"
import type { AskRecord, World } from "./World.ts"

/**
 * How a turn answers: the canned turn, or the words for models off, the budget spent, or a failure.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type TurnMode = "canned" | "off" | "overBudget" | "failed"

// The server tells the app nothing of these changes: the app reads them again itself.
const QUIET = { quiet: true }

/**
 * A conversation's start, as a saved action carries it.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ConversationInput {
  readonly account: AccountId | null
  readonly subject: Subject | null
  readonly intent: "repurpose" | null
}

// The turns a world has streaming, by run id: each world's own, so a replay finds the turn its start made again.
const turns = new WeakMap<World, Map<string, CannedTurn>>()

/**
 * Reads the turn run `runId` streams, made by {@link sendAsk}. It is undefined before the run starts and after {@link
 * finishAsk} ends it.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const turnOf = (world: World, runId: string): CannedTurn | undefined => turns.get(world)?.get(runId)

const recordOf = (world: World, id: unknown) => world.asks.find((record) => record.conversation.id === id)

// The conversation moves to the top with its title, if it had none yet.
const touch = (world: World, record: AskRecord, title: string | null, at: number) => {
  record.conversation = new Conversation({
    ...record.conversation,
    title: record.conversation.title ?? title,
    updatedAt: DateTime.makeUnsafe(at)
  })

  world.asks = [record, ...world.asks.filter((each) => each !== record)]
}

/**
 * A conversation started on the web (`input` as JSON), at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const startConversation = defineAction("startConversation", (world, json, at) => {
  const input = JSON.parse(String(json)) as ConversationInput
  world.asks.unshift(newConversation(world, input, actionTime(at)))
}, QUIET)

/**
 * A conversation deleted.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const deleteConversation = defineAction("deleteConversation", (world, id) => {
  world.asks = world.asks.filter((record) => record.conversation.id !== id)
}, QUIET)

/**
 * The owner's `text` in a conversation at `at`, and the turn run `runId` answers it with (`mode`). Does nothing when
 * the world has no such conversation.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const sendAsk = defineAction("sendAsk", (world, id, text, runId, mode, at) => {
  const record = recordOf(world, id)
  if (record === undefined) return

  const now = actionTime(at)
  const words = String(text)
  const run = String(runId)
  const conversation = record.conversation.id

  record.messages.push(yourMessage(world, words, now))
  touch(world, record, words.slice(0, 48) || "Screenshot", now)

  const turn = mode === "off" ?
    wordsTurn(world, conversation, run, CANNED_WORDS.off, now) :
    mode === "overBudget" ?
    wordsTurn(world, conversation, run, CANNED_WORDS.overBudget, now) :
    mode === "failed" ?
    failedTurn(world, conversation, run, now) :
    cannedTurn(world, record, run, now)

  const streaming = turns.get(world) ?? new Map<string, CannedTurn>()
  turns.set(world, streaming.set(run, turn))
}, QUIET)

/**
 * The memory run `runId` proposed joins memory, so accepting it works.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const proposeFromAsk = defineAction("proposeFromAsk", (world, runId) => {
  const proposal = turnOf(world, String(runId))?.proposal
  if (proposal === undefined || proposal === null) return []

  addProposal(world, proposal)

  return [LiveEvent.cases.Changed.make({ change: "memory.changed" })]
})

/**
 * Run `runId` ended at `at`, whole or `cut` off, and its messages are stored.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const finishAsk = defineAction("finishAsk", (world, id, runId, cut, at) => {
  const run = String(runId)
  const turn = turnOf(world, run)
  turns.get(world)?.delete(run)

  const record = recordOf(world, id)
  if (turn === undefined || record === undefined) return

  record.messages.push(
    ...(cut === true
      ? turn.messages.slice(0, 1).map((each) => new Message({ ...each, interrupted: true }))
      : turn.messages)
  )

  touch(world, record, null, actionTime(at))
}, QUIET)

/**
 * A screenshot uploaded for Ask is kept (its bytes in the blob store), so a conversation about it can show it.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const keepScreenshot = defineAction("keepScreenshot", (world, mediaId) => {
  world.media.add(String(mediaId))
}, QUIET)
