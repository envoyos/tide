import { Conflict } from "@envoyos/tide-domain/Errors"
import { Data, Effect } from "effect"

export class UploadFailed extends Data.TaggedError("UploadFailed")<{ readonly status: number }> {}

// Resolve the transfer implementation before reserving any storage.
export const transfer = Effect.tryPromise(async () => (await import("./transfer.ts")).uploadImage)

/** Only the API can distinguish quota denial from an already used upload ticket. */
export function uploadProblem(error: unknown) {
  if (error instanceof Conflict && error.reason === "storageFull") {
    return "Storage is full. Open Settings, then Storage, to check available space."
  }
  if (error instanceof UploadFailed && error.status === 409) {
    return "Check available space in Settings, then retry the upload."
  }
  return "Check the connection and try again."
}
