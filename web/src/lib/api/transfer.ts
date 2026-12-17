import { Effect } from "effect"
import { browserRegistry } from "../atomRegistry.ts"
import { apiConnectionAtom } from "./client.ts"
import { UploadFailed } from "./imageUpload.ts"

/** PUT an authorized image and interrupt the transfer if its caller stops waiting. */
export function uploadImage(url: string, file: File, onProgress?: (fraction: number) => void) {
  // fetch can't report what it has sent; XMLHttpRequest can.
  return Effect.callback<void, UploadFailed>((resume) => {
    const connection = browserRegistry.get(apiConnectionAtom)
    if (!connection || new URL(url, location.href).origin !== location.origin) {
      return resume(Effect.fail(new UploadFailed({ status: 403 })))
    }
    const request = new XMLHttpRequest()
    request.open("PUT", url)
    request.setRequestHeader("x-csrf", connection.csrf)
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
