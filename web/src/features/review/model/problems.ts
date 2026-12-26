/**
 * What went wrong with a draft review, in words that say what to do about it.
 * @stability unstable
 * @since 0.1.0
 */
import {
  Conflict,
  Internal,
  InvalidRequest,
  NotFound,
  PayloadTooLarge,
  RateLimited,
  ReviewsOff,
  Unauthenticated,
  Unavailable
} from "@envoyos/tide-domain/Errors"

import { ImageUnprepared } from "./previewImage.ts"

/**
 * Words a failed review request for the dialog and the toast.
 * @stability unstable
 * @category formatting
 * @since 0.1.0
 */
export const reviewProblem = (error: unknown): string => {
  if (error instanceof ReviewsOff) {
    return error.reason === "disabled"
      ? "Draft reviews are off on the Tide server."
      : "Tide isn’t allowed to share documents. Allow it in Console, then try again."
  }

  if (error instanceof Conflict) {
    return error.reason === "reviewLimit"
      ? "This draft already has five approved copies. Revoke a link to share another."
      : "The saved draft changed. Close this and open it again to share its current text."
  }

  if (error instanceof NotFound) {
    return error.resource === "media"
      ? "This image is no longer in the draft."
      : error.resource === "review"
      ? "This link was already revoked."
      : "This draft is closed or expired, so it can’t be shared."
  }

  if (error instanceof ImageUnprepared) {
    return "This image couldn’t be prepared. Try another image or share just the text."
  }

  if (error instanceof PayloadTooLarge) return "These images are too large to share together. Leave one out."
  if (error instanceof InvalidRequest) return "Choose saved draft text or attach an image."
  if (error instanceof Unauthenticated) return "You’re signed out. Sign in again to share this draft."
  if (error instanceof RateLimited) return "Too many requests. Wait a minute, then try again."
  if (error instanceof Unavailable || error instanceof Internal) return "Tide couldn’t do this now. Try again shortly."

  return "Couldn’t reach Tide. Check the connection and try again."
}

/**
 * Whether a refused approval certainly made no link. Any other failure may have lost the answer after the link was
 * made.
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const isRefusal = (error: unknown): boolean =>
  error instanceof ReviewsOff || error instanceof Conflict || error instanceof NotFound ||
  error instanceof PayloadTooLarge || error instanceof InvalidRequest || error instanceof Unauthenticated ||
  error instanceof RateLimited
