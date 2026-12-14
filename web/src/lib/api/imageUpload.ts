import { Conflict } from "@envoyos/tide-domain/Errors"
import { Data, Effect } from "effect"

class UploadFailed extends Data.TaggedError("UploadFailed")<{ readonly status: number }> {}

/** PUT an authorized image and interrupt the transfer if its caller stops waiting. */
export function uploadImage(url: string, file: File, onProgress?: (fraction: number) => void) {
  // fetch can't report what it has sent; XMLHttpRequest can.
  return Effect.callback<void, UploadFailed>((resume) => {
    const request = new XMLHttpRequest()
    request.open("PUT", url)
    request.setRequestHeader("Content-Type", file.type)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total)
    }
    request.onload = () =>
      resume(
        request.status >= 200 && request.status < 300
          ? Effect.void
          : Effect.fail(new UploadFailed({ status: request.status }))
      )
    request.onerror = () => resume(Effect.fail(new UploadFailed({ status: 0 })))
    request.send(file)
    return Effect.sync(() => request.abort())
  })
}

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
