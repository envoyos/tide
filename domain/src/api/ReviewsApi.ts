/**
 * @since 0.1.0
 */
import * as HttpApi from "effect/http-api/HttpApi"
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as HttpApiSchema from "effect/http-api/HttpApiSchema"
import * as Schema from "effect/Schema"
import { Authentication } from "../Auth.ts"
import { Conflict, Forbidden, InvalidRequest, NotFound, ReviewsOff } from "../Errors.ts"
import { MediaId, SuggestionId } from "../Ids.ts"
import { Approval, Inventory, ReviewId, ReviewLink } from "../review/Review.ts"

const suggestion = { suggestion: SuggestionId }

/**
 * A saved draft shared for review: the owner's approved copies and their comments (`list`), one of the draft's images
 * for the browser to flatten into a preview (`image`, answered with the image's own content type), a copy approved
 * behind a new link (`publish`, whose URL is in that answer alone), and a link revoked with its copy (`revoke`). A
 * browser session only: a device token is `Forbidden`. Listing and revoking still work while sharing is off
 * ({@link ReviewsOff}). `publish` refuses text the saved draft doesn't hold (`Conflict { staleUpdate }`) and a sixth
 * copy (`Conflict { reviewLimit }`).
 *
 * @stability unstable
 * @category groups
 * @since 0.1.0
 */
export class ReviewsApi extends HttpApiGroup.make("reviews").add(
  HttpApiEndpoint.get("list", "/reviews/:suggestion", {
    params: suggestion,
    success: Inventory,
    error: [Forbidden, ReviewsOff]
  }),
  HttpApiEndpoint.get("image", "/reviews/:suggestion/images/:media", {
    params: { ...suggestion, media: MediaId },
    success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array({ contentType: "image/*" })),
    error: [Forbidden, ReviewsOff, NotFound]
  }),
  // The owner approves exactly what is published, so a field Tide doesn't know refuses the approval.
  HttpApiEndpoint.post("publish", "/reviews/:suggestion", {
    params: suggestion,
    payload: Approval,
    success: ReviewLink.pipe(HttpApiSchema.status("Created")),
    error: [Forbidden, ReviewsOff, NotFound, Conflict, InvalidRequest]
  }).annotate(HttpApi.PayloadParseOptions, { onExcessProperty: "error" }),
  HttpApiEndpoint.delete("revoke", "/reviews/:suggestion/:id/:share", {
    params: { ...suggestion, id: ReviewId, share: Schema.String.check(Schema.isUUID()) },
    success: HttpApiSchema.NoContent,
    error: [Forbidden, ReviewsOff, NotFound]
  })
).middleware(Authentication) {}
