import { assert, it } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { InstallationId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { Reservation } from "@envoyos/sdk/Storage"
import { Clock, Effect, Option, Schema } from "effect"
import { FetchHttpClient } from "effect/http"
import { createHash, randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { AppConfig } from "../../../../src/config/AppConfig.ts"
import { capabilities } from "../../../../src/platform/Capabilities.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { isStorageOutage } from "../../../../src/platform/storage/StorageError.ts"
import { TestDatabase } from "../../../utils/TestStores.ts"

const sha256 = (body: Uint8Array) => createHash("sha256").update(body).digest("hex")

it.effect("uploads go straight to Core: reserved and signed per part, published once, and downloaded from Core", () =>
  Effect.gen(function*() {
    const owner = randomUUID()
    const prefix = "users/" + fromUUID(owner, "user") + "/"
    const key = prefix + "photo.png"
    const body = Buffer.from("a png's bytes")
    const contentType = "image/png"
    const calls: Array<string> = []
    const attempts: Array<string> = []
    const id = randomUUID()
    let revoked = ""
    let refusal: string | undefined
    let published = false
    let reserved = 0

    const background = (actor: string) => InstalledSession.of({
      installation: InstallationId.make(randomUUID()),
      actor: { kind: "owner", id: PrincipalId.make(actor), fresh: false },
      name: "Tide",
      revision: 1,
      csrf: "",
      check: () => Effect.fail(new AccessDenied()),
      invoke: Effect.fnUntraced(
        function*(
          operation: string,
          resource: string,
          payload: Schema.Json
        ): Effect.fn.Return<Schema.Json, AccessDenied> {
          assert.strictEqual(actor, owner)
          assert.strictEqual(resource, "files")
          calls.push(operation)
          if (operation === revoked) return yield* new AccessDenied()
          if (refusal !== undefined) return { storageFailure: refusal }
          const input = payload as Record<string, Schema.Json>

          switch (operation) {
            case "storage.objects.read": {
              if (input.capacity) return { used: published ? body.length : 0, reserved, retained: 0, limit: 100 }
              if (input.download) {
                return { url: "https://core.example.org/public/files?grant=g", bytes: 13, sha256: sha256(body) }
              }
              assert.deepStrictEqual(payload, { id, offset: 0 })
              return { body: body.toString("base64"), sha256: sha256(body), bytes: body.length }
            }
            case "storage.objects.reserve": {
              const request = Schema.decodeUnknownSync(Reservation)(payload)
              attempts.push(request.key)
              reserved = request.bytes
              const partSize = request.bytes === 2500 ? 1024 : 5 * 1024 ** 2
              return {
                id: randomUUID(),
                objectId: id,
                bytes: request.bytes,
                sha256: request.sha256,
                partSize,
                expiresAt: (yield* Clock.currentTimeMillis) + 86_400_000,
                state: "pending",
                received: []
              }
            }
            case "storage.objects.write": {
              if (input.abort) return true
              if (input.body !== undefined) return true
              return { url: "https://core.example.org/public/files?part=" + String(input.number) }
            }
            case "storage.objects.publish": {
              published = true
              reserved = 0
              return {
                id,
                name: "photo.png",
                bytes: body.length,
                sha256: sha256(body),
                mediaType: contentType,
                version: 1
              }
            }
            case "storage.objects.delete":
              return true
            default:
              return assert.fail(operation)
          }
        }
      )
    })
    const storage = yield* ObjectStorage.pipe(Effect.provide(ObjectStorage.layer(background)))

    // One signed URL per part; the key names the image, so it is the retry key.
    const multipart = yield* storage.reserveUpload(prefix + "big.gif", {
      contentType: "image/gif",
      bytes: 2500,
      sha256: "0".repeat(64)
    })
    assert.deepStrictEqual(
      [...multipart.parts],
      [1, 2, 3].map((n) => "https://core.example.org/public/files?part=" + n)
    )
    assert.strictEqual(multipart.partSize, 1024)
    // The part URLs lapse before the reservation does.
    assert.strictEqual(multipart.expiresAt, 5 * 60_000)
    assert.strictEqual(attempts.at(-1), prefix + "big.gif")

    const upload = yield* storage.reserveUpload(key, { contentType, bytes: body.length, sha256: sha256(body) })
    assert.deepStrictEqual(upload.parts, ["https://core.example.org/public/files?part=1"])
    // Core's reservation is the only one: Tide adds nothing of its own.
    assert.deepStrictEqual(yield* storage.quota(fromUUID(owner, "user")), { stored: 0, reserved: 13, limit: 100 })

    refusal = "Incomplete"
    assert.deepStrictEqual(yield* storage.publishUpload(key, upload.id), { _tag: "Missing" })
    refusal = "Integrity"
    assert.deepStrictEqual(yield* storage.publishUpload(key, upload.id), { _tag: "Rejected" })
    refusal = "QuotaExceeded"
    assert.strictEqual(
      (yield* Effect.flip(storage.reserveUpload(key, { contentType, bytes: 1, sha256: sha256(body) }))).operation,
      "quota"
    )
    refusal = "Unavailable"
    assert.isTrue(isStorageOutage(yield* Effect.flip(storage.publishUpload(key, upload.id))))
    assert.strictEqual(capabilities.storage, "unavailable")
    refusal = "Conflict"
    // An upload that already ended holds nothing to release.
    yield* storage.abortUpload(key, upload.id)
    refusal = undefined

    assert.deepStrictEqual(yield* storage.publishUpload(key, upload.id), {
      _tag: "Published",
      bytes: body.length,
      contentType
    })
    assert.strictEqual(capabilities.storage, "available")
    const publishes = calls.filter((call) => call === "storage.objects.publish").length
    assert.deepStrictEqual(yield* storage.publishUpload(key, upload.id), {
      _tag: "Published",
      bytes: body.length,
      contentType
    })
    assert.strictEqual(calls.filter((call) => call === "storage.objects.publish").length, publishes)
    assert.deepStrictEqual(yield* storage.head(key), Option.some({ bytes: body.length, contentType }))
    assert.deepStrictEqual(Option.map(yield* storage.peek(key), Buffer.from), Option.some(body))

    assert.strictEqual(yield* storage.signedDownloadUrl(key), "https://core.example.org/public/files?grant=g")
    revoked = "storage.objects.read"
    assert.isTrue(isStorageOutage(yield* Effect.flip(storage.signedDownloadUrl(key))))
    revoked = ""
    assert.strictEqual(
      (yield* Effect.flip(
        storage.signedDownloadUrl(key).pipe(Effect.provideService(InstalledSession, background(randomUUID())))
      )).cause,
      "owner"
    )

    // A server-side write interrupted after reserving retries under the same key, so Core never holds it twice.
    const note = prefix + "note.png"
    revoked = "storage.objects.publish"
    assert.strictEqual((yield* Effect.flip(storage.put(note, { body, contentType }))).operation, "put")
    revoked = ""
    yield* storage.put(note, { body, contentType })
    assert.strictEqual(attempts.at(-1), attempts.at(-2))

    yield* storage.delete(key)
    assert.deepStrictEqual(yield* storage.head(key), Option.none())
    assert.strictEqual((yield* Effect.flip(storage.signedDownloadUrl(key))).cause, "missing")
  }).pipe(
    Effect.provide([
      TestDatabase,
      FetchHttpClient.layer,
      AppConfig.layer("https://tide.example.org", "https://mcp.example.org/mcp")
    ])
  ))
