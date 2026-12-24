import { Conflict } from "@envoyos/tide-domain/Errors"
import { Data, Effect } from "effect"

export class UploadFailed extends Data.TaggedError("UploadFailed")<{ readonly status: number }> {}

// Resolve the transfer implementation before reserving any storage.
export const transfer = Effect.tryPromise(() => import("./transfer.ts"))

/** Storage refuses a full quota when the upload is reserved, so only the API's `Conflict` means storage is full. */
export function uploadProblem(error: unknown) {
  if (error instanceof Conflict && error.reason === "storageFull") {
    return "Storage is full. Open Settings, then Storage, to check available space."
  }

  return "Check the connection and try again."
}
