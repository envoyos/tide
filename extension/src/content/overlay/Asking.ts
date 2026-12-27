/**
 * A conversation with tide about a post: what was said before, the question being answered, and keeping or using an
 * angle. The atoms live in the panel's registry, so removing the panel stops whatever still runs.
 * @stability unstable
 * @since 0.0.1
 */
import type { Angle, AngleId } from "@envoyos/tide-domain/ask/Angles"
import type { AccountId, ConversationId, XPostId } from "@envoyos/tide-domain/Ids"
import { isPrivatePage } from "@envoyos/tide-x/Pages"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Queue from "effect/Queue"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import type * as AtomRegistry from "effect/reactivity/AtomRegistry"
import * as Stream from "effect/Stream"
import { ask, BackgroundError } from "../../protocol/Background.ts"
import { ASK_PORT, type Exchange, type KeepRequest, type Reply, type Turn } from "../../protocol/Overlay.ts"
import { fill } from "./Composer.ts"
import { orProblem, TideProblem } from "./Problem.ts"

/**
 * The post a conversation is about and the account that asks.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Subject {
  readonly account: AccountId
  readonly postId: XPostId
}

/**
 * What was said so far. `conversationId` is `null` until tide starts the conversation.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Talk {
  readonly conversationId: ConversationId | null
  readonly turns: ReadonlyArray<Exchange>
}

/**
 * A conversation nothing was said in.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const NEW_TALK: Talk = { conversationId: null, turns: [] }

/**
 * The last conversation about the post, and the post as tide has it.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const historyAtom = Atom.family(({ account, postId }: Subject) =>
  Atom.make(ask({ type: "askHistory", account, postId }).pipe(Effect.flatMap(orProblem)))
)

/**
 * What the panel shows as said: the last conversation once it loads, then each question and its answer.
 * @stability unstable
 * @category atoms
 * @since 0.0.1
 */
export const talkAtom = Atom.family((subject: Subject) =>
  Atom.writable<Talk, Talk>(
    (get) => AsyncResult.getOrElse(get(historyAtom(subject)), () => NEW_TALK),
    (context, talk) => context.setSelf(talk)
  )
)

// The background answers for as long as the port is open: leaving the stream closes it, and the answer stops.
const replies = (turn: Turn): Stream.Stream<Reply, BackgroundError | TideProblem> =>
  Stream.callback<Reply, BackgroundError | TideProblem>((queue) =>
    Effect.gen(function*() {
      const port = yield* Effect.acquireRelease(
        Effect.try({
          try: () => chrome.runtime.connect({ name: ASK_PORT }),
          catch: (cause) => new BackgroundError({ reason: "unreachable", cause })
        }),
        (port) => Effect.sync(() => port.disconnect())
      )
      port.onMessage.addListener((reply: Reply) => Queue.offerUnsafe(queue, reply))
      port.onDisconnect.addListener(() => {
        // Reading the reason tells Chrome it was seen: left unread, it is listed as an error of the extension.
        const cause = chrome.runtime?.lastError
        Queue.failCauseUnsafe(queue, Cause.fail(new TideProblem({ words: "Lost the connection to tide.", cause })))
      })
      port.postMessage(turn)
    })
  ).pipe(Stream.takeUntil((reply) => reply.type === "done" || reply.type === "problem"))

/**
 * Asks the question it is given and adds the answer to {@link talkAtom} as it arrives. One question at a time.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const answerAtom = Atom.family((subject: Subject) =>
  Atom.fn(Effect.fnUntraced(function*(question: string, get: Atom.FnContext) {
    const talk = talkAtom(subject)
    const id = crypto.randomUUID()
    const { conversationId, turns } = get(talk)
    get.set(talk, { conversationId, turns: [...turns, { id, question, text: "", angles: [] }] })

    const add = (change: (turn: Exchange) => Exchange) => {
      const said = get(talk)
      get.set(talk, { ...said, turns: said.turns.map((turn) => turn.id === id ? change(turn) : turn) })
    }
    yield* replies({ ...subject, conversationId, message: question }).pipe(
      Stream.runForEach(Effect.fnUntraced(function*(reply) {
        if (isPrivatePage(location.pathname)) return yield* Effect.interrupt
        switch (reply.type) {
          case "started":
            return get.set(talk, { ...get(talk), conversationId: reply.id })
          case "text":
            return add((turn) => ({ ...turn, text: turn.text + reply.delta }))
          case "angles":
            return add((turn) => ({ ...turn, angles: [...turn.angles, ...reply.angles] }))
          case "problem":
            return yield* new TideProblem({ words: reply.problem })
          case "done":
            return
        }
      }))
    )
  }))
)

/**
 * Stops the answer that is on its way, if one is; what arrived of it stays.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const stopAnswer = (registry: AtomRegistry.AtomRegistry, subject: Subject): void => {
  if (registry.get(answerAtom(subject)).waiting) registry.set(answerAtom(subject), Atom.Interrupt)
}

/**
 * An angle in a conversation.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface AngleKey {
  readonly conversationId: ConversationId
  readonly angleId: AngleId
}

/**
 * Keeps an angle as a suggestion; it succeeds once kept.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const keepAngleAtom = Atom.family((key: AngleKey) =>
  Atom.fn((request: Pick<KeepRequest, "account" | "edited">) =>
    ask({ type: "keepAngle", ...key, ...request }).pipe(Effect.flatMap(orProblem))
  )
)

/**
 * Puts an angle in X's composer or on the clipboard, then keeps it unless it is kept already. It succeeds with what to
 * tell the person about the draft.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const placeAngleAtom = Atom.family((key: AngleKey) =>
  Atom.fn(Effect.fnUntraced(function*(
    { account, angle, edited, postId }: Subject & {
      readonly angle: Angle
      readonly edited: Angle | null
    },
    get: Atom.FnContext
  ) {
    const notice = yield* fill(postId, angle)
    if (notice === null || isPrivatePage(location.pathname)) return null
    const keep = keepAngleAtom(key)
    if (!AsyncResult.isSuccess(get(keep))) get.set(keep, { account, edited })
    return notice
  }))
)
