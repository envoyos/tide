import { InstalledSession } from "@envoyos/runtime/Installed"
import { TideApi } from "@envoyos/tide-domain/Api"
import { Forbidden, ReviewsOff } from "@envoyos/tide-domain/Errors"
import type { SuggestionId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import { HttpServerResponse } from "effect/http"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import * as Option from "effect/Option"

import { requireSession } from "../auth/Authentication.ts"
import { draftReviewsOn } from "./Resolver.ts"
import { approveReview, reviewImage, reviewInventory, withdrawReview } from "./Reviews.ts"

// The owner's own file, shown and read only by Tide's page: never a document of its own, nor a script.
const imageHeaders = {
  "x-content-type-options": "nosniff",
  "cross-origin-resource-policy": "same-origin",
  "content-security-policy": "default-src 'none'; sandbox"
}

/**
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const ReviewsHandlers = HttpApiBuilder.group(
  TideApi,
  "reviews",
  Effect.fn(function*(handlers) {
    const enabled = yield* draftReviewsOn

    // Core decides sharing for the browser's own session, so a device never shares a draft.
    const asOwner = Effect.fnUntraced(function*<A, E, R>(
      suggestionId: SuggestionId,
      action: (source: Parameters<typeof reviewInventory>[0]) => Effect.Effect<A, E, R>
    ) {
      const { user } = yield* requireSession
      const session = yield* Effect.serviceOption(InstalledSession)
      if (Option.isNone(session)) return yield* new Forbidden({ reason: "sessionRequired" })

      return yield* action({ userId: user.id, suggestionId }).pipe(
        Effect.provideService(InstalledSession, session.value)
      )
    })

    const whileOn = enabled ? Effect.void : Effect.fail(new ReviewsOff({ reason: "disabled" }))

    return handlers.handleAll({
      list: Effect.fn(function*({ params }) {
        return yield* asOwner(params.suggestion, (source) => reviewInventory(source, enabled))
      }),
      image: Effect.fn(function*({ params }) {
        const file = yield* asOwner(
          params.suggestion,
          (source) => Effect.andThen(whileOn, reviewImage(source, params.media))
        )

        return HttpServerResponse.uint8Array(file.body, { contentType: file.contentType, headers: imageHeaders })
      }),
      publish: Effect.fn(function*({ params, payload }) {
        return yield* asOwner(params.suggestion, (source) => Effect.andThen(whileOn, approveReview(source, payload)))
      }),
      revoke: Effect.fn(function*({ params }) {
        yield* asOwner(params.suggestion, (source) => withdrawReview(source, params.id, params.share))
      })
    })
  })
)
