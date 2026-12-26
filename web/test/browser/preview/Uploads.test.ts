import { assert, describe, it } from "@effect/vitest"
import { InvalidRequest } from "@envoyos/tide-domain/Errors"
import { ACTIONS } from "@envoyos/tide-preview/actions"
import { mockApi } from "@envoyos/tide-preview/server/MockApi"
import { PreviewStore } from "@envoyos/tide-preview/store"
import { NOW } from "@envoyos/tide-preview/testing/FixedTime"
import { PreviewApi } from "@envoyos/tide-preview/testing/PreviewApi"
import { fakeUploads } from "@envoyos/tide-preview/uploads"
import * as Effect from "effect/Effect"
import { sha256Of, uploadImage } from "../../../src/lib/api/transfer.ts"

const MB = 1024 * 1024

// A PNG's signature, then made-up bytes: big enough to take several parts.
const imageOf = (bytes: number) => {
  const data = crypto.getRandomValues(new Uint8Array(bytes).subarray(0, 65_536))
  const file = new Uint8Array(bytes)
  for (let at = 0; at < bytes; at += data.length) file.set(data.subarray(0, Math.min(data.length, bytes - at)), at)
  file.set([137, 80, 78, 71, 13, 10, 26, 10])
  return new File([file], "draft.png", { type: "image/png" })
}

// Preview's storage answers the signed part PUTs, as `install` sets it up on the page.
fakeUploads()

describe("draft images in preview", () => {
  const draftPost = Effect.gen(function*() {
    const { client } = yield* PreviewApi
    const [account] = yield* client.accounts.list({ query: {} })
    const { suggestion } = yield* client.suggestions.create({
      payload: { account: account!.id, kind: "post", draft: { kind: "post", text: "Shipped the CSV import." } }
    })
    return suggestion
  })

  it.effect("upload in parts, keep their bytes out of the saved actions, and come back after a reload", () =>
    Effect.gen(function*() {
      const { client } = yield* PreviewApi
      const suggestion = yield* draftPost
      const file = imageOf(Math.round(2.5 * MB))
      const upload = yield* client.suggestions.upload({
        params: { id: suggestion.id },
        payload: { contentType: "image/png", bytes: file.size, sha256: yield* sha256Of(file) }
      })
      yield* uploadImage(upload, file)
      yield* client.suggestions.confirmMedia({ params: { id: suggestion.id, mediaId: upload.mediaId }, payload: {} })
      const saved = sessionStorage.getItem("tide:preview:actions")?.length ?? 0

      const reloaded = mockApi(new PreviewStore("heavy", ACTIONS, NOW, "Europe/London"))
      const response = yield* Effect.promise(() =>
        reloaded.handler(new Request(`http://preview.test/tide/media/${upload.mediaId}`))
      )
      const { url } = yield* Effect.promise(() => response.json() as Promise<{ url: string }>)
      const kept = yield* Effect.promise(() => fetch(url).then((each) => each.arrayBuffer()))
      yield* Effect.promise(() => reloaded.dispose())

      assert.deepStrictEqual(
        [upload.parts.length, saved < 20_000, new Uint8Array(kept)],
        [3, true, new Uint8Array(yield* Effect.promise(() => file.arrayBuffer()))]
      )
    }).pipe(Effect.provide(PreviewApi.layer("heavy"))))

  it.effect("refuse an upload whose bytes don't match the digest declared", () =>
    Effect.gen(function*() {
      const { client } = yield* PreviewApi
      const suggestion = yield* draftPost
      const file = imageOf(64 * 1024)
      const upload = yield* client.suggestions.upload({
        params: { id: suggestion.id },
        payload: { contentType: "image/png", bytes: file.size, sha256: "0".repeat(64) }
      })
      yield* uploadImage(upload, file)
      const refused = yield* Effect.flip(
        client.suggestions.confirmMedia({ params: { id: suggestion.id, mediaId: upload.mediaId }, payload: {} })
      )
      assert.deepStrictEqual(refused, new InvalidRequest({ field: "media", problem: "invalid" }))
    }).pipe(Effect.provide(PreviewApi.layer("heavy"))))
})
