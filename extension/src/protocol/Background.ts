/**
 * Asking the background, from the popup, the options page and the overlay.
 * @stability unstable
 * @since 0.0.1
 */
import * as Data from "effect/Data"
import * as Effect from "effect/Effect"
import type { Answer, Answers, FailureReason, Message } from "./Messages.ts"

/**
 * The background could not answer. `unreachable` when the message never got an answer: it is restarting, or the
 * extension was updated and this page is from before.
 * @stability unstable
 * @category errors
 * @since 0.0.1
 */
export class BackgroundError extends Data.TaggedError("BackgroundError")<{
  readonly reason: FailureReason | "unreachable"
  readonly cause?: unknown
}> {}

/**
 * Sends `message` to the background and succeeds with its answer.
 * @stability unstable
 * @category requests
 * @since 0.0.1
 */
export const ask = <M extends Message>(message: M): Effect.Effect<Answers[M["type"]], BackgroundError> =>
  Effect.tryPromise({
    try: () => chrome.runtime.sendMessage<M, Answer<Answers[M["type"]]> | undefined>(message),
    catch: (cause) => new BackgroundError({ reason: "unreachable", cause })
  }).pipe(
    Effect.flatMap((answer) =>
      answer?.ok === true
        ? Effect.succeed(answer.value)
        : Effect.fail(new BackgroundError({ reason: answer?.reason ?? "unreachable" }))
    )
  )

/**
 * What to tell the person when the background could not answer.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const problemWords = ({ reason }: Pick<BackgroundError, "reason">): string => {
  switch (reason) {
    case "diskFull":
      return "This computer's disk is full. Free some space and try again."
    case "unavailable":
      return "The browser couldn't open tide's storage. Restart the browser and try again."
    case "unreachable":
      return "The extension isn't answering. Reload this page and try again."
    case "refused":
    case "invalid":
    case "failed":
      return "Something went wrong in the extension. Try again."
  }
}
