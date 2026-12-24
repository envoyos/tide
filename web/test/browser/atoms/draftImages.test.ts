import { describe, expect, it } from "@effect/vitest"
import { MediaId, SuggestionId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"

import { uploadImageAtom } from "../../../src/atoms/draftImages.ts"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { answered, serve } from "../server.ts"

const ID = SuggestionId.make("suggestion_01jf8zq3m27ab8c4d5e6f7g8ha")
const MEDIA = MediaId.make("media_01m9d3xr80f8dr5gymwqvafe61")
const DRAFT_MEDIA = `/tide/suggestions/${ID}/media`

describe("uploadImageAtom", () => {
  it.effect("a confirmation whose answer is lost takes the image back out, so another try can't attach it twice", () =>
    Effect.gen(function*() {
      yield* Effect.promise(() =>
        serve(DRAFT_MEDIA, {
          status: 200,
          body: {
            mediaId: MEDIA,
            parts: [`${location.origin}/storage/part-1`],
            partSize: 1024,
            expiresAt: "2026-12-24T10:00:00.000Z"
          }
        })
      )
      yield* Effect.promise(() => serve("/storage/part-1", { status: 200 }))
      yield* Effect.promise(() => serve(`${DRAFT_MEDIA}/${MEDIA}/confirm`, null))
      yield* Effect.promise(() => serve(`${DRAFT_MEDIA}/${MEDIA}`, { status: 204 }))
      const registry = AtomRegistry.make()
      registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
      const atom = uploadImageAtom("lost")
      yield* AtomRegistry.mount(registry, atom)

      registry.set(atom, {
        id: ID,
        part: 0,
        file: new File(["png"], "a.png", { type: "image/png" }),
        onProgress: () => {}
      })
      const exit = yield* Effect.exit(AtomRegistry.getResult(registry, atom, { suspendOnWaiting: true }))

      const removals = yield* Effect.promise(() => answered(`${DRAFT_MEDIA}/${MEDIA}`))
      expect([Exit.isFailure(exit), removals]).toStrictEqual([true, 1])
    }))
})
