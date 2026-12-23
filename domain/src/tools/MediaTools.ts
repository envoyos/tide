/**
 * The tools that put images in a suggestion's draft.
 *
 * @since 0.0.1
 */
import * as Tool from "effect/ai/Tool"
import * as Schema from "effect/Schema"
import { MediaUpload, Sha256 } from "../api/SuggestionsApi.ts"
import { MediaId, SuggestionId } from "../Ids.ts"
import { Suggestion } from "../suggestions/Suggestion.ts"
import { inline } from "./Parameters.ts"
import { ToolFailure } from "./ToolFailure.ts"

const MediaIdParam = inline(MediaId)
const SuggestionIdParam = inline(SuggestionId)

/**
 * `tide_media_upload_url`: short-lived URLs to PUT one image for a suggestion, part by part.
 *
 * @stability unstable
 * @category tools
 * @since 0.0.1
 */
export const MediaUploadUrl = Tool.make("tide_media_upload_url", {
  description: "Signed URLs to PUT an image for a suggestion (PNG, JPEG, WebP up to 5 MB, GIF up to 15 MB), given " +
    "its size and SHA-256 hex digest: PUT each part's partSize bytes in order (the last part the rest), then " +
    "tide_media_confirm.",
  parameters: Schema.Struct({
    id: SuggestionIdParam,
    contentType: Schema.Literals(["image/png", "image/jpeg", "image/webp", "image/gif"]),
    bytes: Schema.Int.check(Schema.isGreaterThan(0)),
    sha256: Sha256
  }),
  success: MediaUpload,
  failure: ToolFailure
})

/**
 * `tide_media_confirm`: attaches an uploaded image to the draft (a thread's part, the first by default).
 *
 * @stability unstable
 * @category tools
 * @since 0.0.1
 */
export const MediaConfirm = Tool.make("tide_media_confirm", {
  description: "Attach an uploaded image to the suggestion's draft (part: a thread's part, 0 by default).",
  parameters: Schema.Struct({
    id: SuggestionIdParam,
    mediaId: MediaIdParam,
    part: Schema.optionalKey(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)))
  }),
  success: Suggestion,
  failure: ToolFailure
}).annotate(Tool.Idempotent, true)
