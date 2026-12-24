import { assert, describe, layer } from "@effect/vitest"
import { Conflict, InvalidRequest, Unavailable } from "@envoyos/tide-domain/Errors"
import { DeviceId, XPostId } from "@envoyos/tide-domain/Ids"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import * as TestClock from "effect/testing/TestClock"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { SuggestionMedia } from "../../../../src/modules/suggestions/SuggestionMedia.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { plainPost } from "../../../fixtures/Posts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { savePosts } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { IMAGE } from "../../../utils/TestHttp.ts"
import { CoreFiles, sha256Of, StorageLimits, StorageOutage } from "../../../utils/TestStores.ts"

const USER = { kind: "owner" } as const
const CYCLE = { kind: "cycle", deviceId: DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69") } as const
const TARGET = XPostId.make("2130361565185044645")
// A GIF's header: what the file really is when it was announced as a PNG.
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0])
// The digest of an upload whose bytes are never sent.
const UNSENT = "0".repeat(64)

// Where a confirmed image is published.
const keyOf = (userId: string, suggestionId: string, upload: { readonly mediaId: string }) =>
  `users/${userId}/suggestions/${suggestionId}/${upload.mediaId}.png`

layer(TestFeatures)("SuggestionMedia", (it) => {
  describe("upload and confirm", () => {
    it.effect("native files and pending uploads share the operator limit", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const storage = yield* ObjectStorage
        const media = yield* SuggestionMedia
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const file = { contentType: "image/png" as const, bytes: IMAGE.length, sha256: sha256Of(IMAGE) }
        const key = `users/${user.id}/profile/avatar.jpg`
        const read = storage.quota(user.id).pipe(Effect.map(({ stored, reserved }) => ({ stored, reserved })))
        ;(yield* StorageLimits).set(user.id, IMAGE.length)
        yield* storage.put(key, { body: IMAGE, contentType: "image/png" })
        assert.deepStrictEqual(yield* read, { stored: IMAGE.length, reserved: 0 })
        assert.deepStrictEqual(
          yield* Effect.flip(media.upload(user.id, made.id, file)),
          new Conflict({ reason: "storageFull" })
        )
        yield* storage.delete(key)

        const upload = yield* media.upload(user.id, made.id, file)
        assert.deepStrictEqual(yield* read, { stored: 0, reserved: IMAGE.length })
        assert.strictEqual(
          (yield* Effect.flip(storage.put(key, { body: IMAGE, contentType: "image/png" }))).operation,
          "quota"
        )
        yield* (yield* CoreFiles).send(upload, IMAGE)
        yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0)
        assert.deepStrictEqual(yield* read, { stored: IMAGE.length, reserved: 0 })
        assert.deepStrictEqual(Option.getOrThrow(yield* storage.get(keyOf(user.id, made.id, upload))).body, IMAGE)
      }))

    it.effect("bytes that don't match the declared digest: refused at confirm, the reservation gone", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const storage = yield* ObjectStorage
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const upload = yield* media.upload(user.id, made.id, {
          contentType: "image/png",
          bytes: IMAGE.length,
          sha256: UNSENT
        })
        yield* (yield* CoreFiles).send(upload, IMAGE)

        const error = yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0).pipe(Effect.flip)

        assert.deepStrictEqual(error, new InvalidRequest({ field: "media", problem: "invalid" }))
        assert.deepStrictEqual(yield* storage.head(keyOf(user.id, made.id, upload)), Option.none())
        assert.deepStrictEqual(yield* storage.quota(user.id), { stored: 0, reserved: 0, limit: 1_000_000_000 })
        assert.strictEqual(
          (yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0).pipe(Effect.flip))._tag,
          "NotFound"
        )
      }))

    it.effect("confirmed by the owner: in the owner's version, copied from the author's draft", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          CYCLE,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion

        const upload = yield* media.upload(user.id, made.id, {
          contentType: "image/png",
          bytes: IMAGE.length,
          sha256: sha256Of(IMAGE)
        })
        yield* (yield* CoreFiles).send(upload, IMAGE)
        const confirmed = yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0)

        assert.deepStrictEqual(
          [confirmed.draft, confirmed.yourDraft],
          [{ kind: "visual", brief: "A chart" }, { kind: "visual", brief: "A chart", media: [upload.mediaId] }]
        )
        assert.isTrue(Option.isSome(yield* (yield* ObjectStorage).head(keyOf(user.id, made.id, upload))))
      }))

    it.effect("confirmed by the cycle on its proposal, on a thread's second part: in its own draft, there", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          CYCLE,
          {
            account: account.id,
            kind: "thread",
            draft: { kind: "thread", parts: [{ text: "One" }, { text: "Two" }] }
          },
          { dryRun: false }
        )).suggestion

        const upload = yield* media.upload(user.id, made.id, {
          contentType: "image/png",
          bytes: IMAGE.length,
          sha256: sha256Of(IMAGE)
        })
        yield* (yield* CoreFiles).send(upload, IMAGE)
        const confirmed = yield* media.confirm(user.id, CYCLE, made.id, upload.mediaId, 1)

        assert.deepStrictEqual(
          [confirmed.draft, confirmed.yourDraft],
          [{ kind: "thread", parts: [{ text: "One" }, { text: "Two", media: [upload.mediaId] }] }, null]
        )
      }))

    it.effect("an image for a reply, which holds none: Conflict, mediaLimit", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        yield* savePosts(user.id, [plainPost({ id: TARGET })])
        const made = (yield* (yield* Suggestions).create(
          user.id,
          CYCLE,
          { account: account.id, kind: "reply", draft: { kind: "reply", angle: "Ask how" }, targetPostId: TARGET },
          { dryRun: false }
        )).suggestion

        const error = yield* media.upload(user.id, made.id, {
          contentType: "image/png",
          bytes: IMAGE.length,
          sha256: sha256Of(IMAGE)
        }).pipe(
          Effect.flip
        )

        assert.deepStrictEqual(error, new Conflict({ reason: "mediaLimit" }))
      }))

    it.effect("a GIF uploaded as a PNG: refused at confirm, the file deleted", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const storage = yield* ObjectStorage
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const upload = yield* media.upload(user.id, made.id, {
          contentType: "image/png",
          bytes: GIF.length,
          sha256: sha256Of(GIF)
        })
        yield* (yield* CoreFiles).send(upload, GIF)

        const error = yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0).pipe(Effect.flip)

        assert.deepStrictEqual(error, new InvalidRequest({ field: "media", problem: "invalid" }))
        assert.deepStrictEqual(yield* storage.head(keyOf(user.id, made.id, upload)), Option.none())
      }))

    it.effect("confirmed before uploading: InvalidRequest, missing", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const upload = yield* media.upload(user.id, made.id, { contentType: "image/png", bytes: 100, sha256: UNSENT })

        const error = yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0).pipe(Effect.flip)

        assert.deepStrictEqual(error, new InvalidRequest({ field: "media", problem: "missing" }))
      }))

    it.effect("a PNG over 5 MB: InvalidRequest, outOfRange", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion

        const error = yield* (yield* SuggestionMedia).upload(user.id, made.id, {
          contentType: "image/png",
          bytes: 5_000_001,
          sha256: UNSENT
        })
          .pipe(Effect.flip)

        assert.deepStrictEqual(error, new InvalidRequest({ field: "bytes", problem: "outOfRange" }))
      }))

    it.effect("a fifth image: Conflict, mediaLimit", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        for (let n = 0; n < 4; n++) {
          yield* media.upload(user.id, made.id, { contentType: "image/png", bytes: 100, sha256: UNSENT })
        }

        const error = yield* media.upload(user.id, made.id, { contentType: "image/png", bytes: 100, sha256: UNSENT })
          .pipe(Effect.flip)

        assert.deepStrictEqual(error, new Conflict({ reason: "mediaLimit" }))
      }))

    it.effect("a thread's fifth image: added on another part, refused on a full one", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          {
            account: account.id,
            kind: "thread",
            draft: { kind: "thread", parts: [{ text: "One" }, { text: "Two" }] }
          },
          { dryRun: false }
        )).suggestion
        const uploaded = Effect.gen(function*() {
          const upload = yield* media.upload(user.id, made.id, {
            contentType: "image/png",
            bytes: IMAGE.length,
            sha256: sha256Of(IMAGE)
          })
          yield* (yield* CoreFiles).send(upload, IMAGE)
          return upload.mediaId
        })
        for (let n = 0; n < 4; n++) yield* media.confirm(user.id, USER, made.id, yield* uploaded, 0)

        const full = yield* media.confirm(user.id, USER, made.id, yield* uploaded, 0).pipe(Effect.flip)
        const fifth = yield* uploaded
        const confirmed = yield* media.confirm(user.id, USER, made.id, fifth, 1)

        assert.deepStrictEqual(full, new InvalidRequest({ field: "mediaId", problem: "notAllowed" }))
        assert.deepStrictEqual(
          confirmed.yourDraft?.kind === "thread" ? confirmed.yourDraft.parts.map((part) => part.media?.length) : [],
          [4, 1]
        )
      }))

    it.effect("storage down: upload, confirm and remove are Unavailable, and work once it is back", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const outage = yield* StorageOutage
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const file = { contentType: "image/png" as const, bytes: IMAGE.length, sha256: sha256Of(IMAGE) }
        const down = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
          Effect.sync(() => (outage.down = true)).pipe(
            Effect.andThen(Effect.flip(effect)),
            Effect.ensuring(Effect.sync(() => (outage.down = false)))
          )
        const unavailable = new Unavailable({ dependency: "storage", retryAfterSeconds: null })

        assert.deepStrictEqual(yield* down(media.upload(user.id, made.id, file)), unavailable)
        const upload = yield* media.upload(user.id, made.id, file)
        yield* (yield* CoreFiles).send(upload, IMAGE)
        assert.deepStrictEqual(yield* down(media.confirm(user.id, USER, made.id, upload.mediaId, 0)), unavailable)
        yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0)
        assert.deepStrictEqual(yield* down(media.remove(user.id, made.id, upload.mediaId)), unavailable)
        yield* media.remove(user.id, made.id, upload.mediaId)
      }))

    it.effect("another user's suggestion: NotFound", () =>
      Effect.gen(function*() {
        const owner = yield* ownerFixture
        const other = yield* ownerFixture
        const account = yield* (yield* Accounts).create(owner.user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          owner.user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion

        const error = yield* (yield* SuggestionMedia).upload(other.user.id, made.id, {
          contentType: "image/png",
          bytes: 100,
          sha256: UNSENT
        })
          .pipe(Effect.flip)

        assert.strictEqual(error._tag, "NotFound")
      }))
  })

  describe("sweep", () => {
    it.effect("an upload never confirmed, after an hour: forgotten", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* (yield* Suggestions).create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const upload = yield* media.upload(user.id, made.id, { contentType: "image/png", bytes: 100, sha256: UNSENT })

        assert.strictEqual((yield* (yield* ObjectStorage).quota(user.id)).reserved, 100)

        yield* TestClock.adjust(Duration.minutes(61))
        yield* media.sweep(user.id)
        const error = yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0).pipe(Effect.flip)

        assert.strictEqual(error._tag, "NotFound")
        assert.strictEqual((yield* (yield* ObjectStorage).quota(user.id)).reserved, 0)
      }))

    it.effect("a skipped draft's image, a week later: deleted with its file", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const storage = yield* ObjectStorage
        const lifecycle = yield* Suggestions
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* lifecycle.create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const upload = yield* media.upload(user.id, made.id, {
          contentType: "image/png",
          bytes: IMAGE.length,
          sha256: sha256Of(IMAGE)
        })
        yield* (yield* CoreFiles).send(upload, IMAGE)
        yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0)
        yield* lifecycle.skip(user.id, USER, made.id, ["other"], undefined)

        yield* TestClock.adjust(Duration.days(8))
        yield* media.sweep(user.id)

        assert.deepStrictEqual(yield* storage.head(keyOf(user.id, made.id, upload)), Option.none())
      }))

    it.effect("a skipped draft's image, after six days: kept", () =>
      Effect.gen(function*() {
        const media = yield* SuggestionMedia
        const storage = yield* ObjectStorage
        const lifecycle = yield* Suggestions
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("sample123"))
        const made = (yield* lifecycle.create(
          user.id,
          USER,
          { account: account.id, kind: "visual", draft: { kind: "visual", brief: "A chart" } },
          { dryRun: false }
        )).suggestion
        const upload = yield* media.upload(user.id, made.id, {
          contentType: "image/png",
          bytes: IMAGE.length,
          sha256: sha256Of(IMAGE)
        })
        yield* (yield* CoreFiles).send(upload, IMAGE)
        yield* media.confirm(user.id, USER, made.id, upload.mediaId, 0)
        yield* lifecycle.skip(user.id, USER, made.id, ["other"], undefined)

        yield* TestClock.adjust(Duration.days(6))
        yield* media.sweep(user.id)

        assert.isTrue(Option.isSome(yield* storage.head(keyOf(user.id, made.id, upload))))
      }))
  })
})
