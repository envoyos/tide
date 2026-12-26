import { MAX_MESSAGE_LENGTH } from "@envoyos/tide-domain/ask/Conversation"
import { InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import { ConversationId, MessageId, type UserId } from "@envoyos/tide-domain/Ids"
import type * as AgUiSchema from "effect/ai/AgUiSchema"
import type * as Cause from "effect/Cause"
import * as Context from "effect/Context"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Queue from "effect/Queue"
import * as Schema from "effect/Schema"
import * as Stream from "effect/Stream"
import { typeid } from "typeid-js"
import { Models } from "../../platform/models/Models.ts"
import { AskToolkitLive } from "./AskTools.ts"
import { askTurn, type Stopped } from "./AskTurn.ts"
import { Conversations } from "./Conversations.ts"

interface Run {
  readonly userId: UserId
  readonly stopped: Deferred.Deferred<Stopped>
}

/**
 * Ask tide's runs: one turn of a conversation, streamed as AG-UI events. The history comes from tide's records (never
 * from the client); the turn checks the caps and the subject first (answering in words, with no model call, when the
 * budget is spent, the models are off or the post was never captured), then runs up to 8 Sonnet rounds with Ask's
 * tools, stores each round as it ends, shows `angles_show` calls as angle cards, and ends with the conversation's
 * title (while it has none) and what it noted from the owner's words ("Save this?").
 *
 * A turn runs apart from the response streaming it: a client that goes away stops the turn, and the round as far as
 * it got is stored as `interrupted`. One turn runs per user and surface at a time.
 *
 * @stability experimental
 * @category services
 * @since 0.0.1
 */
export class Ask extends Context.Service<Ask, {
  /**
   * Starts a turn; before anything is stored, `InvalidRequest` on `messages` without words or with too many, on `runId`
   * while another turn runs; `NotFound` for another's conversation.
   */
  readonly run: (
    userId: UserId,
    input: AgUiSchema.RunAgentInput
  ) => Effect.Effect<Stream.Stream<AgUiSchema.Event>, InvalidRequest | NotFound>
  /** Stops one of the user's runs: the round going on is stored as far as it got. */
  readonly cancel: (userId: UserId, runId: string) => Effect.Effect<void, NotFound>
}>()("@envoyos/tide-server/Ask") {
  static readonly layer = Layer.effect(
    Ask,
    Effect.gen(function*() {
      const conversations = yield* Conversations
      const routing = yield* Models
      const turn = yield* askTurn
      const scope = yield* Effect.scope
      const runs = new Map<string, Run>()
      // One turn per user and surface. In process: one `api` runner serves today; a split deployment needs a shared
      // lock here.
      const busy = new Set<string>()

      const run = Effect.fn("Ask.run")(function*(userId: UserId, input: AgUiSchema.RunAgentInput) {
        // AG-UI sends the thread id as plain text.
        const threadId = input.threadId
        if (!Schema.is(ConversationId)(threadId)) return yield* new NotFound({ resource: "conversation", id: threadId })
        const conversation = yield* conversations.get(userId, threadId)
        const last = input.messages.at(-1)
        const text = last?.role !== "user" ? "" : (typeof last.content === "string" ?
          last.content :
          last.content.flatMap((part) => part.type === "text" ? [part.text] : []).join("\n")).trim()
        if (text.length === 0 || text.length > MAX_MESSAGE_LENGTH) {
          return yield* new InvalidRequest({ field: "messages", problem: text.length === 0 ? "missing" : "outOfRange" })
        }
        const lock = `${userId}:${conversation.surface}`
        if (busy.has(lock) || runs.has(input.runId)) {
          return yield* new InvalidRequest({ field: "runId", problem: "notAllowed" })
        }
        busy.add(lock)
        const release = Effect.sync(() => busy.delete(lock))

        const thread = yield* conversations.thread(userId, conversation.id).pipe(Effect.onError(() => release))
        // A turn answered in words never stored the subject, so the subject is read until a message carries it.
        const subjectRead = thread.messages.some((message) =>
          message.role === "user" && message.parts.some((part) => part.type === "xPost")
        )
        const messageId = MessageId.make(typeid("message").toString())
        const stopped = yield* Deferred.make<Stopped>()
        runs.set(input.runId, { userId, stopped })
        const done = Effect.sync(() => runs.delete(input.runId)).pipe(Effect.andThen(release))

        const events = yield* Queue.unbounded<AgUiSchema.Event, Cause.Done>()
        const answered = turn({ userId, conversation, thread, subjectRead, messageId, text, stopped, input }).pipe(
          Stream.runIntoQueue(events)
        )
        yield* Models.pin(routing, userId, answered).pipe(
          Effect.ensuring(done),
          Effect.forkIn(scope)
        )
        return Stream.fromQueue(events).pipe(Stream.ensuring(Deferred.succeed(stopped, "disconnected")))
      })

      const cancel = Effect.fn("Ask.cancel")(function*(userId: UserId, runId: string) {
        const active = runs.get(runId)
        if (active === undefined || active.userId !== userId) return yield* new NotFound({ resource: "run", id: runId })
        yield* Deferred.succeed(active.stopped, "cancelled")
      })

      return Ask.of({ run, cancel })
    })
  ).pipe(Layer.provide(AskToolkitLive))
}
