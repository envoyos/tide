// Asking for a stored capture's parse, and asking again when its run was lost: each ask also arms a one-off timer for
// the hour it was made in, so the resume runs only while some capture asked for then may still be waiting.
import { schedule } from "@envoyos/runtime/Jobs"
import type { CaptureId, UserId } from "@envoyos/tide-domain/Ids"
import type * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import { type Intents, reference } from "../../roles/Intents.ts"

/**
 * How long a stored capture waits after its parse was asked for before it is asked for again: longer than a parse's
 * three attempts of ten minutes each.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const REDISPATCH_AFTER = Duration.hours(1)

const HOUR_MS = Duration.toMillis(Duration.hours(1))

/**
 * The hour `at` falls in, counted from the epoch: the parses asked for in one hour share one resume timer.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const hourOf = (at: DateTime.Utc): number => Math.floor(at.epochMilliseconds / HOUR_MS)

/**
 * Asks for the parse of one capture at `at`, inside the caller's transaction, with the timer that resumes it. Each ask
 * is its own generation, so a capture asked for again after a lost run gets a run of its own. The resume's arming is
 * asked for once an hour: the outbox keeps one intent per input.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const askParse = Effect.fnUntraced(function*(
  queue: Intents["Service"],
  userId: UserId,
  captureId: CaptureId,
  at: DateTime.Utc
) {
  yield* queue(userId, "capture.parse", { capture: reference(captureId) }, at.epochMilliseconds)
  yield* queue(userId, "capture.arm", { hour: hourOf(at) })
})

/**
 * Arms the owner's one-off `capture.resume` for `hour`: due {@link REDISPATCH_AFTER} after the hour ends, when every
 * parse asked for in it is due for another ask. Arming the same hour again changes nothing.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const armResume = Effect.fn("Captures.armResume")(function*(hour: number) {
  yield* schedule({
    job: "capture.resume",
    version: 1,
    key: `capture.resume.${hour}`,
    input: { hour },
    at: (hour + 1) * HOUR_MS + Duration.toMillis(REDISPATCH_AFTER),
    misfire: "catch_up_once",
    expiresAfterMs: Duration.toMillis(Duration.days(1))
  })
})
