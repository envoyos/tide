/**
 * What went wrong with something asked from the overlay, in words for the person.
 * @stability unstable
 * @since 0.0.1
 */
import * as Data from "effect/Data"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type BackgroundError, problemWords } from "../../protocol/Background.ts"

/**
 * tide was asked and said why it couldn't: `words` are shown as they are.
 * @stability unstable
 * @category errors
 * @since 0.0.1
 */
export class TideProblem extends Data.TaggedError("TideProblem")<{
  readonly words: string
  readonly cause?: unknown
}> {}

/**
 * Fails with the problem when `answer` is one.
 * @stability unstable
 * @category combinators
 * @since 0.0.1
 */
export const orProblem = <A extends object>(
  answer: A | { readonly problem: string }
): Effect.Effect<A, TideProblem> =>
  "problem" in answer ? Effect.fail(new TideProblem({ words: answer.problem })) : Effect.succeed(answer)

/**
 * What to tell the person about `result`: `null` while it runs, when it succeeded and when it was stopped.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const problemOf = (result: AsyncResult.AsyncResult<unknown, BackgroundError | TideProblem>): string | null => {
  if (!AsyncResult.isFailure(result) || result.waiting || AsyncResult.isInterrupted(result)) return null
  return Option.match(AsyncResult.error(result), {
    onNone: () => problemWords({ reason: "failed" }),
    onSome: (error) => error._tag === "TideProblem" ? error.words : problemWords(error)
  })
}
