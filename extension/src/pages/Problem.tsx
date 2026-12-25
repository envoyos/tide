/**
 * How the popup and the options page say that something failed.
 * @stability unstable
 * @since 0.0.1
 */
import { Alert } from "@envoyos/tide-ui/alert"
import * as Cause from "effect/Cause"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import type { StorageError } from "../platform/StorageError.ts"
import { type BackgroundError, problemWords } from "../protocol/Background.ts"
import type { Status } from "../protocol/Status.ts"

/**
 * Why `result` failed, and what to do about it; nothing while it is tried again.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Problem({ result, title }: {
  readonly result: AsyncResult.AsyncResult<unknown, BackgroundError | StorageError | Cause.NoSuchElementError>
  readonly title?: string
}) {
  if (!AsyncResult.isFailure(result) || result.waiting || AsyncResult.isInterrupted(result)) return null
  const error = Option.getOrUndefined(Cause.findErrorOption(result.cause))
  return (
    <Alert tone="danger" title={title}>
      {problemWords({ reason: error !== undefined && "reason" in error ? error.reason : "failed" })}
    </Alert>
  )
}

const CAPTURE_PROBLEMS = {
  diskFull: "This computer's disk is full. Free some space, and tide saves them again.",
  unavailable: "The browser couldn't open tide's storage. tide keeps trying. If this stays, restart the browser."
}

/**
 * Says that captures can't be stored on this computer, and why; nothing while they can.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function CaptureProblem({ reason }: { readonly reason: Status["captureFailure"] }) {
  if (reason === null) return null
  return (
    <Alert tone="danger" title="New captures aren't being saved">
      {CAPTURE_PROBLEMS[reason]}
    </Alert>
  )
}
