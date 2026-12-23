/**
 * @since 0.0.1
 */
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as HttpApiSchema from "effect/http-api/HttpApiSchema"
import * as Schema from "effect/Schema"
import * as Struct from "effect/Struct"
import { Authentication } from "../Auth.ts"
import { Conflict, Forbidden, InvalidRequest, NotFound, Unavailable } from "../Errors.ts"
import { AccountId, MediaId, SuggestionId, XPostId } from "../Ids.ts"
import { Page, PageQuery } from "../Page.ts"
import { ScheduleWarning } from "../plan/Timing.ts"
import { AccountQuery, QueryList, SinceQuery } from "../Queries.ts"
import { Draft } from "../suggestions/Draft.ts"
import { SuggestionEvent } from "../suggestions/Events.ts"
import { SuggestionFeedback } from "../suggestions/Feedback.ts"
import { SuggestionKind } from "../suggestions/Kinds.ts"
import { NOTE_LIMIT, Priority, SkipReason, SuggestionStatus } from "../suggestions/Lifecycle.ts"
import { Suggestion, SuggestionInput } from "../suggestions/Suggestion.ts"

/**
 * A suggestion with its history, oldest change first.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class SuggestionDetail
  extends Schema.Class<SuggestionDetail>("@envoyos/tide-domain/api/SuggestionsApi/SuggestionDetail")({
    suggestion: Suggestion,
    events: Schema.Array(SuggestionEvent)
  })
{}

/**
 * A suggestion just scheduled, and the posting limits its time breaks (advice: it is scheduled anyway).
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class Scheduled extends Schema.Class<Scheduled>("@envoyos/tide-domain/api/SuggestionsApi/Scheduled")({
  suggestion: Suggestion,
  warnings: Schema.Array(ScheduleWarning)
}) {}

/**
 * Facts about a suggestion being made, for its author to weigh: open suggestions alike (on any of the user's accounts),
 * the accounts' own posts alike from the last 60 days (similarity 0.5 or more, the 5 closest of each), and for a reply,
 * mention reply or quote its target's age (`"3h"`) and reply count at its latest capture.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class Related extends Schema.Class<Related>("@envoyos/tide-domain/api/SuggestionsApi/Related")({
  similarOpen: Schema.Array(
    Schema.Struct({ id: SuggestionId, kind: SuggestionKind, accountId: AccountId, similarity: Schema.Number })
  ),
  similarPosted: Schema.Array(
    Schema.Struct({ postId: XPostId, accountId: AccountId, at: Schema.DateTimeUtc, similarity: Schema.Number })
  ),
  targetAge: Schema.NullOr(Schema.String),
  targetReplies: Schema.NullOr(Schema.Int)
}) {}

/**
 * A suggestion made (or, on a dry run, as it would be: `saved` false, nothing written) with its related facts.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class Created extends Schema.Class<Created>("@envoyos/tide-domain/api/SuggestionsApi/Created")({
  suggestion: Suggestion,
  related: Related,
  saved: Schema.Boolean
}) {}

/**
 * A file's SHA-256 digest in lowercase hex, declared before it is uploaded: storage publishes only bytes that match.
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const Sha256 = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/))

/**
 * Where to upload an image: one signed URL per part, in order, each taking a `PUT` of the file's next `partSize`
 * bytes (the last part the rest) until `expiresAt`. The URLs go straight to storage and take no credentials. Confirm
 * the upload after the last part.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class MediaUpload extends Schema.Class<MediaUpload>("@envoyos/tide-domain/api/SuggestionsApi/MediaUpload")({
  mediaId: MediaId,
  parts: Schema.NonEmptyArray(Schema.String),
  partSize: Schema.Int.check(Schema.isGreaterThan(0)),
  expiresAt: Schema.DateTimeUtc
}) {}

/**
 * How many suggestions of one account wait for review, as Home counts them (`awaitsReview` and not past their time),
 * the one to review next (`now` before `today` before `week`, then the soonest to expire, then the newest), and the
 * next {@link UPCOMING} scheduled from now, the soonest first.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export class SuggestionSummary
  extends Schema.Class<SuggestionSummary>("@envoyos/tide-domain/api/SuggestionsApi/SuggestionSummary")({
    review: Schema.Int,
    next: Schema.NullOr(Suggestion),
    upcoming: Schema.Array(Suggestion)
  })
{}

/**
 * How many scheduled suggestions a {@link SuggestionSummary} holds: Home's "Coming up".
 *
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const UPCOMING = 4

const id = { id: SuggestionId }
const errors = [Forbidden, NotFound, Conflict]
const Note = Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(NOTE_LIMIT))

/**
 * Suggestions for the user's accounts: made (with related facts; `dryRun` saves nothing), listed (newest first, by
 * status, kind and priority, each a repeated key, and changed `since` a time), read with their events, edited by the owner (their version beside the author's), kept,
 * scheduled (with a reminder), skipped with reasons and a note, restored within a week, noted for the agent, posted
 * (with or without the post; an unsure match confirmed or rejected), and given up to four images a post or thread part, uploaded straight to
 * storage. `summary` is what Home shows of one account: the count waiting for review, the next to review and the next
 * scheduled. `feedback` groups what the owner's answers said since a time (7 days by default). Reads take `read`,
 * changes `write`. Another user's suggestion is `NotFound`; a move its status doesn't allow is
 * `Conflict { statusNotAllowed }`; a second open reply, mention reply or quote of one post on one account is
 * `Conflict { openTarget }` with the open one's `existingId`.
 *
 * @stability unstable
 * @category groups
 * @since 0.0.1
 */
export class SuggestionsApi extends HttpApiGroup.make("suggestions").add(
  HttpApiEndpoint.post("create", "/suggestions", {
    payload: SuggestionInput.mapFields(Struct.assign({ dryRun: Schema.optionalKey(Schema.Boolean) }), {
      unsafePreserveChecks: true
    }),
    success: Created,
    error: [Forbidden, NotFound, Conflict, InvalidRequest]
  }),
  HttpApiEndpoint.get("list", "/suggestions", {
    query: {
      ...AccountQuery,
      status: QueryList(SuggestionStatus, SuggestionStatus.literals.length),
      kind: QueryList(SuggestionKind, SuggestionKind.literals.length),
      priority: QueryList(Priority, Priority.literals.length),
      ...SinceQuery,
      ...PageQuery
    },
    success: Page(Suggestion),
    error: [Forbidden, NotFound, InvalidRequest]
  }),
  HttpApiEndpoint.get("summary", "/suggestions/summary", {
    query: AccountQuery,
    success: SuggestionSummary,
    error: [Forbidden, NotFound]
  }),
  HttpApiEndpoint.get("feedback", "/suggestions/feedback", {
    query: { account: Schema.optionalKey(AccountId), ...SinceQuery },
    success: SuggestionFeedback,
    error: [Forbidden, NotFound, InvalidRequest]
  }),
  HttpApiEndpoint.get("get", "/suggestions/:id", {
    params: id,
    success: SuggestionDetail,
    error: [Forbidden, NotFound]
  }),
  HttpApiEndpoint.patch("edit", "/suggestions/:id", {
    params: id,
    payload: Schema.Struct({ draft: Draft }),
    success: Suggestion,
    error: [...errors, InvalidRequest]
  }),
  HttpApiEndpoint.post("keep", "/suggestions/:id/keep", { params: id, success: Suggestion, error: errors }),
  HttpApiEndpoint.post("schedule", "/suggestions/:id/schedule", {
    params: id,
    payload: Schema.Struct({ at: Schema.DateTimeUtc }),
    success: Scheduled,
    error: [...errors, InvalidRequest]
  }),
  HttpApiEndpoint.post("unschedule", "/suggestions/:id/unschedule", { params: id, success: Suggestion, error: errors }),
  HttpApiEndpoint.post("skip", "/suggestions/:id/skip", {
    params: id,
    payload: Schema.Struct({
      reasons: Schema.Array(SkipReason).check(Schema.isMaxLength(SkipReason.literals.length)),
      note: Schema.optionalKey(Note)
    }),
    success: Suggestion,
    error: errors
  }),
  HttpApiEndpoint.post("restore", "/suggestions/:id/restore", { params: id, success: Suggestion, error: errors }),
  HttpApiEndpoint.post("note", "/suggestions/:id/note", {
    params: id,
    payload: Schema.Struct({ text: Schema.NullOr(Note) }),
    success: Suggestion,
    error: [Forbidden, NotFound]
  }),
  HttpApiEndpoint.post("post", "/suggestions/:id/posted", {
    params: id,
    payload: Schema.Struct({ postId: Schema.optionalKey(XPostId) }),
    success: Suggestion,
    error: errors
  }),
  HttpApiEndpoint.post("confirmPost", "/suggestions/:id/posted/confirm", {
    params: id,
    payload: Schema.Struct({ postId: XPostId }),
    success: Suggestion,
    error: [...errors, InvalidRequest]
  }),
  HttpApiEndpoint.post("rejectPost", "/suggestions/:id/posted/reject", {
    params: id,
    // Without a post: undoes an "I posted it" whose post tide hasn't seen.
    payload: Schema.Struct({ postId: Schema.optionalKey(XPostId) }),
    success: Suggestion,
    error: errors
  }),
  HttpApiEndpoint.post("upload", "/suggestions/:id/media", {
    params: id,
    payload: Schema.Struct({
      contentType: Schema.Literals(["image/png", "image/jpeg", "image/webp", "image/gif"]),
      bytes: Schema.Int,
      sha256: Sha256
    }),
    success: MediaUpload,
    error: [Forbidden, NotFound, Conflict, InvalidRequest, Unavailable]
  }),
  HttpApiEndpoint.post("confirmMedia", "/suggestions/:id/media/:mediaId/confirm", {
    params: { ...id, mediaId: MediaId },
    payload: Schema.Struct({ part: Schema.optionalKey(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0))) }),
    success: Suggestion,
    error: [Forbidden, NotFound, InvalidRequest, Unavailable]
  }),
  HttpApiEndpoint.delete("removeMedia", "/suggestions/:id/media/:mediaId", {
    params: { ...id, mediaId: MediaId },
    success: HttpApiSchema.NoContent,
    error: [Forbidden, NotFound, Unavailable]
  })
).middleware(Authentication) {}
