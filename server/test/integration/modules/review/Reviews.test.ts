import { assert, it } from "@effect/vitest"
import { PrincipalId } from "@envoyos/sdk/Identifiers"
import { Exchange } from "@envoyos/sdk/Installation"
import { Inventory, ReviewId, ReviewLink } from "@envoyos/tide-domain/review/Review"
import { eq } from "drizzle-orm"
import { ConfigProvider, DateTime, Effect, Layer, Schema } from "effect"
import { layerWebCrypto } from "effect/crypto/Digest"
import { HttpClient, type HttpClientRequest, HttpClientResponse, HttpRouter, HttpServer } from "effect/http"
import { createHash, createHmac, randomUUID } from "node:crypto"
import { fromString, toUUID } from "typeid-js"

import { application } from "../../../../src/Application.ts"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Devices } from "../../../../src/modules/devices/Devices.ts"
import { expireReviews, resolveReview } from "../../../../src/modules/review/Reviews.ts"
import { draftReviews } from "../../../../src/modules/review/tables.ts"
import { SuggestionMedia } from "../../../../src/modules/suggestions/SuggestionMedia.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { Idempotency } from "../../../../src/platform/http/Idempotency.ts"
import { tideHttp } from "../../../../src/platform/http/Installed.ts"
import { idempotencyKeys } from "../../../../src/platform/http/tables.ts"
import { RateLimiterLive } from "../../../../src/platform/ratelimit/RateLimits.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { ownerFixture, testClient } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { IMAGE } from "../../../utils/TestHttp.ts"
import { authorization, proofKey, watch } from "../../../utils/TestIssuer.ts"
import { CoreFiles, sha256Of } from "../../../utils/TestStores.ts"

const author = { kind: "owner" } as const
const origin = "https://tide.example.org"
const installation = randomUUID()
const credential = randomUUID()
const key = proofKey(credential)
const issuer = "https://api.example.org"
const binding = { installation, origin, issuer, application: "tide" }
const csrf = randomUUID()
const share = randomUUID()
const token = randomUUID()
const url = "https://share.example.org/#" + token
const publish = Schema.Struct({
  id: ReviewId,
  revision: Schema.String,
  options: Schema.Struct({ actions: Schema.Array(Schema.String), live: Schema.Boolean, expiresAt: Schema.Int })
})
// A refusal's own fields, which tell the owner what to do about it.
const refusal = (response: Response) =>
  Effect.promise(async (): Promise<Record<string, unknown>> => ({
    status: response.status,
    ...await response.json() as object
  }))
const decode = <A, I>(response: Response, schema: Schema.Codec<A, I>) =>
  Effect.promise(() => response.json()).pipe(Effect.flatMap(Schema.decodeUnknownEffect(Schema.toCodecJson(schema))))

it.live("only owners can publish a pinned excerpt, read comments and withdraw a review", () =>
  Effect.gen(function*() {
    const db = yield* Database
    const { user } = yield* ownerFixture
    const account = yield* (yield* Accounts).create(user.id, accountInput("private123"))
    const suggestions = yield* Suggestions
    const draft = { kind: "visual", brief: "private prompt", caption: "Private lead. Approved sentence." } as const
    const made = (yield* suggestions.create(
      user.id,
      author,
      { account: account.id, kind: "visual", draft, why: "private analysis" },
      { dryRun: false }
    )).suggestion
    yield* suggestions.note(user.id, author, made.id, "private comment")
    const media = yield* SuggestionMedia
    const upload = yield* media.upload(user.id, made.id, {
      contentType: "image/png",
      bytes: IMAGE.length,
      sha256: sha256Of(IMAGE)
    })
    yield* (yield* CoreFiles).send(upload, IMAGE)
    yield* media.confirm(user.id, author, made.id, upload.mediaId, 0)
    const path = "/tide/reviews/" + made.id
    const image = path + "/images/" + upload.mediaId
    const userId = toUUID(fromString(user.id, "user"))
    const sessions = {
      owner: { id: userId, kind: "owner", fresh: false },
      other: { id: randomUUID(), kind: "owner", fresh: false },
      guest: { id: userId, kind: "guest", fresh: false }
    } as const
    const published: Array<typeof publish.Type> = []
    let allowed = false
    let coreDown = false
    const calls: Array<string> = []
    const files = (yield* CoreFiles).session(PrincipalId.make(userId))
    const client = HttpClient.make((request) => {
      assert.strictEqual(request.url, issuer + "/installed/session")
      if (request.body._tag !== "Uint8Array") return assert.fail("Expected a JSON body")
      const input = Schema.decodeUnknownSync(Schema.fromJsonString(Exchange))(
        new TextDecoder().decode(request.body.body)
      )
      const reply = (output: object) =>
        HttpClientResponse.fromWeb(request, Response.json({ ...binding, _tag: input._tag, ...output }))
      // The owner's request reads the image from Core's storage, as in production.
      if (input._tag === "Data" && input.resource === "files") {
        return files.invoke(input.operation, input.resource, input.payload).pipe(
          Effect.orDie,
          Effect.map((value) => reply({ allowed: true, value }))
        )
      }
      return Effect.sync(() => exchange(request, input, reply))
    })
    const exchange = (
      request: HttpClientRequest.HttpClientRequest,
      input: typeof Exchange.Type,
      reply: (output: object) => HttpClientResponse.HttpClientResponse
    ) => {
      if (input._tag === "Watch") return watch(request)
      if (input._tag === "Authorize") {
        return reply(authorization(credential, input.token, {
          ...binding,
          actor: sessions[input.token.replace(/0+$/, "") as keyof typeof sessions],
          name: "Tide",
          revision: 1,
          csrf,
          operations: allowed ? ["sharing.documents"] : []
        }))
      }
      if (input._tag !== "Data") return assert.fail("Unexpected external operation")
      assert.strictEqual(input.operation, "sharing.documents")
      assert.strictEqual(input.resource, "draft")
      const { action } = Schema.decodeUnknownSync(Schema.Struct({ action: Schema.String }))(input.payload)
      calls.push(action)
      if (coreDown) return HttpClientResponse.fromWeb(request, new Response(null, { status: 502 }))
      if (action === "publish") {
        published.push(Schema.decodeUnknownSync(publish)(input.payload))
        return reply({ allowed, value: { id: share, token, url } })
      }
      if (action === "revoke") return reply({ allowed, value: true })
      assert.strictEqual(action, "list")
      const { options } = published[0]!
      return reply({ allowed, value: [{ ...options, id: share, uses: 1, comments: ["Looks good."] }] })
    }
    const serve = Effect.fnUntraced(function*(enabled: boolean) {
      const config = ConfigProvider.layer(ConfigProvider.fromUnknown({
        ENVOYOS_ISSUER: issuer,
        ENVOYOS_ORIGIN: origin,
        ENVOYOS_INSTALLATION: installation,
        ENVOYOS_CREDENTIAL: credential,
        ...(enabled ? { TIDE_DRAFT_REVIEWS: "true" } : {})
      }))
      const { access, routes } = yield* tideHttp(application, origin).pipe(
        Effect.provideService(HttpClient.HttpClient, client),
        Effect.provide(config)
      )
      const { dispose, handler } = HttpRouter.toWebHandler(
        routes.pipe(
          Layer.provideMerge([access, RateLimiterLive, Idempotency.layer]),
          Layer.provideMerge([TestFeatures, config, layerWebCrypto, HttpServer.layerServices])
        ),
        { disableLogger: true }
      )
      yield* Effect.addFinalizer(() => Effect.promise(dispose))
      return (method: string, route: string, actor: string, body?: unknown, headers: Record<string, string> = {}) =>
        Effect.promise(() => handler(new Request(origin + route, {
          method,
          headers: {
            host: new URL(origin).host,
            "content-type": "application/json",
            ...(actor ? { cookie: "__Host-installed=" + actor.padEnd(43, "0"), origin, "x-csrf": csrf } : {}),
            ...headers
          },
          ...(body ? { body: JSON.stringify(body) } : {})
        })))
    })
    const request = yield* serve(true)
    const off = yield* serve(false)
    const content = "Approved sentence."
    const approval = { approved: true, content, comments: false, images: [] }
    assert.strictEqual((yield* request("GET", path, "guest")).status, 401)
    assert.strictEqual((yield* request("GET", image, "guest")).status, 401)
    assert.strictEqual((yield* request("POST", path, "guest", approval)).status, 401)
    assert.strictEqual((yield* request("POST", path, "owner", approval, { "x-csrf": "wrong" })).status, 401)
    assert.strictEqual(
      (yield* request("POST", path, "", approval, { authorization: "Bearer tide_extension_example" })).status,
      403
    )
    const device = yield* (yield* Devices).create(user.id, { name: "Agent", scopes: ["read", "write"] }, testClient)
    assert.deepStrictEqual(
      yield* refusal(
        yield* request("POST", path, "", approval, { authorization: "Bearer " + device.token })
      ),
      { status: 403, _tag: "Forbidden", reason: "sessionRequired" }
    )
    assert.deepStrictEqual(yield* refusal(yield* request("POST", path, "owner", approval)), {
      status: 403,
      _tag: "ReviewsOff",
      reason: "notGranted"
    })
    allowed = true
    assert.deepStrictEqual(yield* refusal(yield* off("POST", path, "owner", approval)), {
      status: 403,
      _tag: "ReviewsOff",
      reason: "disabled"
    })
    assert.strictEqual((yield* request("POST", path, "other", approval)).status, 404)
    assert.strictEqual((yield* request("GET", image, "other")).status, 404)
    assert.strictEqual((yield* request("POST", path, "owner", { ...approval, approved: false })).status, 400)
    assert.deepStrictEqual(
      yield* refusal(yield* request("POST", path, "owner", { ...approval, content: draft.brief })),
      { status: 409, _tag: "Conflict", reason: "staleUpdate" }
    )
    assert.strictEqual((yield* request("POST", path, "owner", { ...approval, extra: "private" })).status, 400)
    assert.deepStrictEqual(calls, [])

    coreDown = true
    assert.deepStrictEqual(yield* refusal(yield* request("POST", path, "owner", approval)), {
      status: 503,
      _tag: "Unavailable",
      dependency: "platform",
      retryAfterSeconds: null
    })
    coreDown = false
    calls.length = 0

    // The link's secret stays out of the kept replies, though the caller asks for one.
    const replayKey = randomUUID()
    const textOnly = yield* request("POST", path, "owner", approval, { "idempotency-key": replayKey })
    assert.strictEqual(textOnly.status, 201)
    assert.strictEqual(textOnly.headers.get("cache-control"), "no-store")
    assert.deepStrictEqual(yield* db.select().from(idempotencyKeys).where(eq(idempotencyKeys.key, replayKey)), [])
    const text = published[0]!
    assert.deepStrictEqual(text.options.actions, ["preview"])
    assert.isFalse(text.options.live)
    assert.deepStrictEqual(yield* resolveReview("draft", text.id), {
      title: "Draft for review",
      content,
      revision: text.revision
    })
    assert.isUndefined(yield* resolveReview("files", text.id))
    const preview = yield* request("GET", image, "owner")
    assert.strictEqual(preview.status, 200)
    assert.strictEqual(preview.headers.get("content-type"), "image/png")
    assert.strictEqual(preview.headers.get("content-security-policy"), "default-src 'none'; sandbox")
    assert.deepStrictEqual(new Uint8Array(yield* Effect.promise(() => preview.arrayBuffer())), IMAGE)
    // An 8×8 black square from the browser canvas.
    const jpeg =
      "/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJUAB//Z"
    const selected = { ...approval, comments: true, images: [{ id: upload.mediaId, jpeg }] }
    assert.strictEqual(
      (yield* request("POST", path, "owner", {
        ...selected,
        images: [...selected.images, ...selected.images]
      })).status,
      404
    )
    const created = yield* request("POST", path, "owner", selected)
    assert.strictEqual(created.status, 201)
    const review = published[1]!
    assert.deepStrictEqual(review.options.actions, ["preview", "comment"])
    assert.isFalse(review.options.live)
    assert.strictEqual((yield* decode(created, ReviewLink)).url, url)
    const { id: reviewId, revision, options } = review
    const title = "Draft for review"
    const view = { content, title, revision, images: [jpeg] }
    assert.strictEqual(revision, createHash("sha256").update(JSON.stringify([title, content, [jpeg]])).digest("hex"))
    const query = {
      nonce: randomUUID(),
      at: Date.now(),
      descriptor: {
        ...options,
        revision,
        id: reviewId,
        resource: "draft",
        installation,
        format: 1,
        renderer: "document"
      }
    }
    const proof = {
      "x-envoyos-proof": createHmac("sha256", key).update("envoyos:document:1:" + JSON.stringify(query)).digest(
        "base64url"
      )
    }
    const resolver = "/envoyos/document"
    assert.strictEqual((yield* request("POST", resolver, "", query)).status, 404)
    assert.strictEqual((yield* request("POST", resolver, "owner", query, proof)).status, 404)
    assert.strictEqual((yield* off("POST", resolver, "", query, proof)).status, 404)
    const reply = yield* request("POST", resolver, "", query, proof)
    assert.strictEqual(reply.status, 200)
    assert.deepStrictEqual(yield* Effect.promise(() => reply.json()), { nonce: query.nonce, view })
    assert.deepStrictEqual(calls, ["publish", "publish"])
    const inventory = yield* decode(yield* off("GET", path, "owner"), Inventory)
    assert.isFalse(inventory.enabled)
    assert.strictEqual(inventory.remaining, 3)
    assert.strictEqual(inventory.reviews[0]?.excerpt, content)
    assert.deepStrictEqual(inventory.reviews[0]?.comments, ["Looks good."])
    // Two are active, so three more fill the draft.
    for (let copy = 0; copy < 3; copy++) {
      assert.strictEqual((yield* request("POST", path, "owner", approval)).status, 201)
    }
    assert.deepStrictEqual(yield* refusal(yield* request("POST", path, "owner", approval)), {
      status: 409,
      _tag: "Conflict",
      reason: "reviewLimit"
    })

    const remove = path + "/" + reviewId + "/" + share
    assert.strictEqual((yield* request("DELETE", remove, "guest")).status, 401)
    assert.strictEqual((yield* request("DELETE", remove, "other")).status, 404)
    yield* media.remove(user.id, made.id, upload.mediaId)
    assert.isUndefined(yield* resolveReview("draft", reviewId))
    assert.strictEqual((yield* off("DELETE", remove, "owner")).status, 204)
    assert.strictEqual(calls.at(-1), "revoke")
    yield* suggestions.edit(user.id, author, made.id, { ...draft, caption: "Private revision" })
    assert.strictEqual((yield* resolveReview("draft", text.id))?.content, content)
    yield* suggestions.skip(user.id, author, made.id, [], undefined)
    assert.isUndefined(yield* resolveReview("draft", text.id))
    yield* db.update(draftReviews).set({ expiresAt: DateTime.makeUnsafe(0) }).where(eq(draftReviews.userId, user.id))
    yield* expireReviews
    assert.deepStrictEqual(
      yield* db.select().from(draftReviews).where(eq(draftReviews.userId, user.id)),
      []
    )
  }).pipe(Effect.provide(TestFeatures)))
