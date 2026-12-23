import { TideApi } from "@envoyos/tide-domain/Api"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import { requestOwner, requireScope } from "../auth/Authentication.ts"
import { Posting } from "./Posting.ts"
import { SuggestionFeedback } from "./SuggestionFeedback.ts"
import { SuggestionMedia } from "./SuggestionMedia.ts"
import { Suggestions } from "./Suggestions.ts"
import { SuggestionSummaries } from "./SuggestionSummaries.ts"

/** Feedback reads this far back when the query names no time. */
const FEEDBACK_WINDOW = Duration.days(7)

/**
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const SuggestionsHandlers = HttpApiBuilder.group(
  TideApi,
  "suggestions",
  Effect.fn(function*(handlers) {
    const lifecycle = yield* Suggestions
    const posting = yield* Posting
    const media = yield* SuggestionMedia
    const feedback = yield* SuggestionFeedback
    const summaries = yield* SuggestionSummaries
    const writer = Effect.zip(requireScope("write"), requestOwner)

    return handlers.handleAll({
      create: Effect.fn(function*({ payload: { dryRun, ...input } }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.create(user.id, owner, input, { dryRun: dryRun ?? false })
      }),
      list: Effect.fn(function*({ query }) {
        const user = yield* requireScope("read")
        return yield* lifecycle.list(user.id, {
          account: query.account,
          statuses: query.status,
          kinds: query.kind,
          priorities: query.priority,
          changedSince: query.since,
          pageSize: query.pageSize,
          pageToken: query.pageToken
        })
      }),
      summary: Effect.fn(function*({ query }) {
        const user = yield* requireScope("read")
        return yield* summaries.summary(user.id, query.account)
      }),
      feedback: Effect.fn(function*({ query }) {
        const user = yield* requireScope("read")
        const since = query.since ?? DateTime.subtractDuration(yield* DateTime.now, FEEDBACK_WINDOW)
        return yield* feedback.feedback(user.id, { since, account: query.account })
      }),
      get: Effect.fn(function*({ params }) {
        const user = yield* requireScope("read")
        return yield* lifecycle.get(user.id, params.id)
      }),
      edit: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.edit(user.id, owner, params.id, payload.draft)
      }),
      keep: Effect.fn(function*({ params }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.keep(user.id, owner, params.id)
      }),
      schedule: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.schedule(user.id, owner, params.id, payload.at)
      }),
      unschedule: Effect.fn(function*({ params }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.unschedule(user.id, owner, params.id)
      }),
      skip: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.skip(user.id, owner, params.id, payload.reasons, payload.note)
      }),
      restore: Effect.fn(function*({ params }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.restore(user.id, owner, params.id)
      }),
      note: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* lifecycle.note(user.id, owner, params.id, payload.text)
      }),
      post: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* posting.post(user.id, owner, params.id, {
          postId: payload.postId ?? null,
          postedAt: null,
          match: { by: "owner", similarity: null, confidence: "sure" }
        })
      }),
      confirmPost: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* posting.confirmPost(user.id, owner, params.id, payload.postId)
      }),
      rejectPost: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* posting.rejectPost(user.id, owner, params.id, payload.postId ?? null)
      }),
      upload: Effect.fn(function*({ params, payload }) {
        const user = yield* requireScope("write")
        return yield* media.upload(user.id, params.id, payload)
      }),
      confirmMedia: Effect.fn(function*({ params, payload }) {
        const [user, owner] = yield* writer
        return yield* media.confirm(user.id, owner, params.id, params.mediaId, payload.part ?? 0)
      }),
      removeMedia: Effect.fn(function*({ params }) {
        const user = yield* requireScope("write")
        yield* media.remove(user.id, params.id, params.mediaId)
      })
    })
  })
)
