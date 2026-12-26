/**
 * The one review route outside Tide's API: Core reads an approved copy here, with its own signed proof.
 * @stability unstable
 * @since 0.1.0
 */
import { documentResolver } from "@envoyos/runtime/Sharing"
import { Config, Effect, Layer } from "effect"

import { resolveReview } from "./Reviews.ts"

/** @internal Whether this server shares drafts: `TIDE_DRAFT_REVIEWS`, off by default. */
export const draftReviewsOn = Config.Boolean("TIDE_DRAFT_REVIEWS").pipe(Config.withDefault(false))

/** @internal */
export const reviewResolver = Layer.unwrap(
  Effect.map(
    draftReviewsOn,
    (enabled) => documentResolver((resource, id) => enabled ? resolveReview(resource, id) : Effect.succeed(undefined))
  )
)
