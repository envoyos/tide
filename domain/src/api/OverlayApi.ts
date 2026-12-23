/**
 * @since 0.0.1
 */
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import { XHandle } from "../accounts/Account.ts"
import { Authentication } from "../Auth.ts"
import { Forbidden, InvalidRequest } from "../Errors.ts"
import { XPostId } from "../Ids.ts"
import { OVERLAY_MAX_IDS, OverlayAnswer } from "../overlay/Overlay.ts"
import { QueryList } from "../Queries.ts"

/**
 * tide inside X: for the posts and authors in view (`postIds` and `handles`, each a repeated key, at most 50), the
 * open suggestion answering each post, the suggestion a post was matched to, and where each author stands. Ids and
 * handles tide holds nothing on are left out, never refused; a malformed one, or more than 50 of either, is a 400. A
 * session or a device with `read`.
 *
 * @stability unstable
 * @category groups
 * @since 0.0.1
 */
export class OverlayApi extends HttpApiGroup.make("overlay").add(
  HttpApiEndpoint.get("read", "/overlay", {
    query: { postIds: QueryList(XPostId, OVERLAY_MAX_IDS), handles: QueryList(XHandle, OVERLAY_MAX_IDS) },
    success: OverlayAnswer,
    error: [Forbidden, InvalidRequest]
  })
).middleware(Authentication) {}
