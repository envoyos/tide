/**
 * The state and moves of one Ask conversation: loading a past thread, starting a new one and streaming each turn.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react/Hooks"
import type { Subject } from "@envoyos/tide-domain/ask/Conversation"
import { NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, ConversationId } from "@envoyos/tide-domain/Ids"
import { toast } from "@envoyos/tide-ui/toast"
import type * as AgUiSchema from "effect/ai/AgUiSchema"
import * as Cause from "effect/Cause"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import { useCallback, useMemo, useRef, useState } from "react"

import type { AskOpening } from "../../../atoms/askSheet.ts"
import { appName } from "../../../lib/session/identity.ts"
import { cancelRunAtom, runAtom, startAtom, threadAtom } from "../atoms/ask.ts"
import { applyEvent, emptyTurn, interrupt, type TideTurn, type Turn, turnsOf } from "../model/thread.ts"

/**
 * One conversation as `useAsk` holds it: what it is about, whether its past thread has loaded, its turns, and the run
 * streaming now.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface AskState {
  readonly title?: string
  /** `null` until the first message starts a conversation. */
  readonly conversationId: ConversationId | null
  /** The account the conversation is for; it can change until the conversation starts. */
  readonly account: AccountId | null
  /** What the conversation is about. */
  readonly subject: Subject | null
  /** `missing`: the server has no such conversation (deleted, or never made); trying again can't help. */
  readonly load: "loading" | "ready" | "failed" | "missing"
  readonly turns: ReadonlyArray<Turn>
  /** The run streaming now. */
  readonly runId: string | null
}

const COULD_NOT_START = `Ask ${appName} couldn't start just now. Try again in a moment.`
const CONNECTION_LOST = "The connection dropped before the answer finished. Try again."
const STILL_RUNNING = "The last answer is still on its way. Try again once it finishes."

// What this screen adds to the past thread, if there is one: the choices for a new conversation, and each turn since.
type Added = Pick<AskState, "conversationId" | "account" | "subject" | "turns" | "runId">

const fresh = (opening: AskOpening, account: AccountId | null): Added => ({
  conversationId: opening._tag === "Past" ? opening.id : null,
  account: opening._tag === "Past" ? null : opening.account ?? account,
  subject: opening._tag === "Past" ? null : opening.subject ?? null,
  turns: [],
  runId: null
})

type Thread = Atom.Type<ReturnType<typeof threadAtom>>

const NO_THREAD: ReturnType<typeof threadAtom> = Atom.make(AsyncResult.initial())

const pastOf = (thread: Thread) => {
  if (AsyncResult.isSuccess(thread)) {
    const { conversation, messages } = thread.value

    return {
      load: "ready",
      title: conversation.title ?? "Untitled conversation",
      account: conversation.accountId,
      subject: conversation.subject,
      turns: turnsOf(messages)
    } as const
  }

  if (!AsyncResult.isFailure(thread) || thread.waiting) return { load: "loading" } as const

  return { load: Cause.squash(thread.cause) instanceof NotFound ? "missing" : "failed" } as const
}

const updateLast = (added: Added, update: (turn: TideTurn) => TideTurn): Added => {
  const last = added.turns.at(-1)
  if (last?._tag !== "Tide") return added

  return { ...added, turns: [...added.turns.slice(0, -1), update(last)] }
}

/**
 * A conversation with Ask tide: a past one read whole when it opens, or a new one that starts on the first message
 * (about `opening`'s subject, for its account). Each message streams one turn over AG-UI, one at a time; Stop cuts it
 * off and Try again sends the last message again.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function useAsk(opening: AskOpening, defaultAccount: AccountId | null) {
  const start = useAtomSet(startAtom, { mode: "promiseExit" })
  const run = useAtomSet(runAtom, { mode: "promiseExit" })
  const cancelRun = useAtomSet(cancelRunAtom, { mode: "promiseExit" })
  const pastId = opening._tag === "Past" ? opening.id : null
  const pastAtom = useMemo(() => pastId === null ? NO_THREAD : threadAtom(pastId), [pastId])
  const thread = useAtomValue(pastAtom)
  const reload = useAtomRefresh(pastAtom)
  const past = useMemo(() => pastId === null ? null : pastOf(thread), [pastId, thread])

  const [added, setAdded] = useState(() => fresh(opening, defaultAccount))
  const lastText = useRef<string | null>(null)

  const turns = useMemo(() => [...past?.turns ?? [], ...added.turns], [added.turns, past])
  const state: AskState = { ...added, load: "ready", ...past, turns }

  const send = useCallback((text: string) => {
    if (state.runId !== null) return

    lastText.current = text
    const runId = crypto.randomUUID()
    setAdded((now) => ({
      ...now,
      runId,
      turns: [...now.turns, { _tag: "You", id: `you-${runId}`, text }, emptyTurn(`turn-${runId}`)]
    }))
    const fail = (message: string) =>
      setAdded((now) => ({ ...updateLast(now, (turn) => interrupt(turn, message)), runId: null }))

    const stream = (threadId: ConversationId) => {
      let opened = false
      let ended = false
      const input: AgUiSchema.RunAgentInput = {
        threadId,
        runId,
        messages: [{ id: `you-${runId}`, role: "user", content: text }],
        tools: [],
        context: []
      }

      return run({
        input,
        onEvent: (event) => {
          opened = true
          if (event.type === "RUN_FINISHED" || event.type === "RUN_ERROR") ended = true
          setAdded((now) => updateLast(now, (turn) => applyEvent(turn, event)))
        }
      }).then((exit) => {
        if (ended) return setAdded((now) => ({ ...now, runId: null }))
        if (exit._tag === "Success" || opened) return fail(CONNECTION_LOST)

        const error = Cause.findErrorOption(exit.cause)
        fail(
          Option.isSome(error) && error.value._tag === "InvalidRequest" && error.value.field === "runId"
            ? STILL_RUNNING
            : COULD_NOT_START
        )
      })
    }

    if (state.conversationId !== null) return void stream(state.conversationId)

    void start({
      ...(state.account === null ? {} : { account: state.account }),
      ...(state.subject === null ? {} : { subject: state.subject }),
      ...(opening._tag === "New" && opening.intent !== undefined ? { intent: opening.intent } : {})
    }).then((started) => {
      if (started._tag === "Failure") return fail(COULD_NOT_START)

      const id = started.value.id
      setAdded((now) => ({ ...now, conversationId: id }))

      return stream(id)
    })
  }, [opening, run, start, state.account, state.conversationId, state.runId, state.subject])

  const stop = useCallback(() => {
    if (state.runId === null) return

    void cancelRun({ params: { id: state.runId } }).then((exit) => {
      if (exit._tag === "Success") return

      const error = Cause.findErrorOption(exit.cause)
      if (Option.isSome(error) && error.value._tag === "NotFound") return

      toast.error({ title: "Couldn't stop the response", description: "Try again in a moment." })
    })
  }, [cancelRun, state.runId])

  const retry = useCallback(() => {
    if (lastText.current !== null) send(lastText.current)
  }, [send])

  /** Who the conversation is for, and what it's about, can change until it starts. */
  const chooseAccount = useCallback(
    (account: AccountId) => setAdded((now) => now.conversationId === null ? { ...now, account } : now),
    []
  )
  const chooseSubject = useCallback(
    (subject: Subject | null) => setAdded((now) => now.conversationId === null ? { ...now, subject } : now),
    []
  )

  return { state, running: state.runId !== null, send, stop, retry, reload, chooseAccount, chooseSubject }
}
