/**
 * Upload failures, their wording, and the transfer code loaded on demand.
 * @stability unstable
 * @since 0.0.1
 */
import { Conflict } from "@envoyos/tide-domain/Errors"
import { Data, Effect } from "effect"

/**
 * A digest or a part upload failed; `status` is the storage's HTTP status, or 0 when there was no answer.
 * @stability unstable
 * @category errors
 * @since 0.0.1
 */
export class UploadFailed extends Data.TaggedError("UploadFailed")<{ readonly status: number }> {}

// Resolve the transfer implementation before reserving any storage.

/**
 * The transfer code, loaded on demand. Resolve it before reserving any storage, so a failed download reserves nothing.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const transfer = Effect.tryPromise(() => import("./transfer.ts"))

/**
 * Words an upload failure for its toast. Storage refuses a full quota when the upload is reserved, so only the API's
 * `Conflict` means storage is full.
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export function uploadProblem(error: unknown) {
  if (error instanceof Conflict && error.reason === "storageFull") {
    return "Storage is full. Open Settings, then Storage, to check available space."
  }

  return "Check the connection and try again."
}
