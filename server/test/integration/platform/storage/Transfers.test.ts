import { assert, it } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { Invalid } from "@envoyos/sdk/Errors"
import { InstallationId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { Reservation } from "@envoyos/sdk/Storage"
import { Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient, HttpRouter } from "effect/http"
import { randomUUID } from "node:crypto"
import { fromUUID } from "typeid-js"

import { AppConfig } from "../../../../src/config/AppConfig.ts"
import { capabilities } from "../../../../src/platform/Capabilities.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { mediaRoutes } from "../../../../src/platform/storage/Transfers.ts"
import { TestDatabase } from "../../../utils/TestStores.ts"

it.live("stages bytes once, validates grants at read time and never retargets an old link", () =>
  Effect.gen(function*() {
    const owner = randomUUID()
    const user = fromUUID(owner, "user")
    const prefix = "users/" + user + "/"
    const key = prefix + "photo.png"
    const attempts: Array<string> = []
    const bytes = Buffer.from("abc")
    const contentType = "image/png"
    const upload = { body: bytes, contentType }
    let revoked = ""
    let refused = ""
    let reserved = 0
    let used = 0
    let id = randomUUID()
    let sha256 = ""
    let body = ""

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
        ): Effect.fn.Return<Schema.Json, AccessDenied | Invalid> {
          assert.strictEqual(actor, owner)
          assert.strictEqual(resource, "files")
          if (operation === revoked) return yield* new AccessDenied()
          if (operation === refused) return yield* new Invalid({})

          switch (operation) {
            case "storage.objects.read": {
              if (Schema.is(Schema.Struct({ capacity: Schema.Literal(true) }))(payload)) {
                return { used, reserved, retained: 0, limit: 5 }
              }
              assert.deepStrictEqual(payload, { id, offset: 0 })
              return { body, sha256, bytes: 3 }
            }
            case "storage.objects.reserve": {
              const request = Schema.decodeUnknownSync(Reservation)(payload)
              attempts.push(request.key)
              sha256 = request.sha256
              reserved = request.bytes
              return {
                id,
                objectId: id,
                bytes: reserved,
                sha256,
                partSize: 1024,
                expiresAt: Date.now() + 60000,
                state: "pending",
                received: body ? [1] : []
              }
            }
            case "storage.objects.write": {
              body = Schema.decodeUnknownSync(Schema.Struct({ body: Schema.String }))(payload).body
              return true
            }
            case "storage.objects.publish": {
              used = reserved
              reserved = 0
              return { id, name: "photo.png", bytes: used, sha256, mediaType: contentType, version: 1 }
            }
            case "storage.objects.delete": {
              assert.deepStrictEqual(payload, { id })
              id = randomUUID()
              body = ""
              used = 0
              return true
            }
            default:
              return assert.fail(operation)
          }
        }
      )
    })
    const storage = yield* ObjectStorage.pipe(Effect.provide(ObjectStorage.layer(background)))
    const { handler, dispose } = HttpRouter.toWebHandler(
      mediaRoutes.pipe(Layer.provideMerge([
        Layer.succeed(Database, yield* Database),
        Layer.succeed(ObjectStorage, storage)
      ])),
      { disableLogger: true }
    )
    yield* Effect.addFinalizer(() => Effect.promise(dispose))
    const get = (url: string) => Effect.promise(() => handler(new Request(url)))
    const put = (url: string) => Effect.promise(() => handler(new Request(url, {
      method: "PUT",
      headers: { "content-type": contentType, "content-length": String(bytes.length) },
      body: bytes
    })))

    const claims = yield* Effect.all([
      Effect.result(storage.signedUploadUrl(key, contentType, 60, bytes.length)),
      Effect.result(storage.signedUploadUrl(prefix + "other", contentType, 60, bytes.length))
    ], { concurrency: 2 })
    assert.strictEqual(claims.filter((c) => c._tag === "Success").length, 1)
    for (const result of claims) if (result._tag === "Failure") assert.strictEqual(result.failure.operation, "quota")
    yield* storage.delete(prefix + "other")
    const url = yield* storage.signedUploadUrl(key, contentType, 60, bytes.length)
    assert.strictEqual((yield* storage.quota(user)).reserved, 3)
    assert.strictEqual(
      (yield* Effect.flip(storage.signedUploadUrl(prefix + "other", contentType, 60, 3))).operation,
      "quota"
    )
    assert.strictEqual((yield* get(url)).status, 404)
    revoked = "storage.objects.read"
    assert.strictEqual((yield* put(url)).status, 503)
    revoked = ""
    const uploads = yield* Effect.all([put(url), put(url)], { concurrency: 2 })
    assert.deepStrictEqual(uploads.map((r) => r.status).sort(), [200, 409])
    assert.isTrue(Option.isNone(yield* storage.get(key)))
    const staged = Option.getOrThrow(yield* storage.get(key + ".pending"))
    assert.deepStrictEqual(staged.body, bytes)

    revoked = "storage.objects.publish"
    assert.strictEqual((yield* Effect.flip(storage.confirmUpload(key, staged))).operation, "put")
    assert.strictEqual(capabilities.storage, "unavailable")
    revoked = ""
    yield* storage.confirmUpload(key, staged)
    assert.strictEqual(capabilities.storage, "available")
    assert.strictEqual(attempts[0], attempts[1])
    assert.strictEqual((yield* put(url)).status, 404)
    assert.strictEqual((yield* Effect.flip(storage.put(key, upload))).operation, "quota")
    assert.strictEqual(
      (yield* Effect.flip(storage.list(prefix).pipe(Effect.provideService(InstalledSession, background(randomUUID())))))
        .cause,
      "owner"
    )

    const download = yield* storage.signedDownloadUrl(key, 60)
    const response = yield* get(download)
    assert.strictEqual(response.status, 200)
    assert.strictEqual(response.headers.get("cache-control"), "private, no-store")
    assert.strictEqual(yield* Effect.promise(() => response.text()), "abc")

    revoked = "storage.objects.read"
    assert.strictEqual((yield* get(download)).status, 503)
    revoked = ""
    // A refusal is no outage: retrying gets the same answer, so it is a defect.
    refused = "storage.objects.read"
    assert.strictEqual((yield* get(download)).status, 500)
    refused = ""
    yield* storage.delete(key)
    yield* storage.put(key, upload)
    assert.notStrictEqual(attempts.at(-1), attempts[0])
    assert.strictEqual((yield* get(download)).status, 404)
    const expired = yield* storage.signedDownloadUrl(key, 0)
    assert.strictEqual((yield* get(expired)).status, 404)
  }).pipe(
    Effect.provide([
      TestDatabase,
      FetchHttpClient.layer,
      AppConfig.layer("https://tide.example.org", "https://mcp.example.org/mcp")
    ])
  ))
