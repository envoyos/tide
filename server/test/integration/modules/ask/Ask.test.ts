import { assert, layer } from "@effect/vitest"
import { MAX_MESSAGE_LENGTH } from "@envoyos/tide-domain/ask/Conversation"
import { InvalidRequest, Unavailable } from "@envoyos/tide-domain/Errors"
import { type ConversationId, type UserId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { Ask, SAY } from "../../../../src/modules/ask/Ask.ts"
import { Conversations } from "../../../../src/modules/ask/Conversations.ts"
import { Screenshots } from "../../../../src/modules/ask/Screenshots.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { ObjectStorage } from "../../../../src/platform/storage/ObjectStorage.ts"
import { plainPost } from "../../../fixtures/Posts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { RecordedModel } from "../../../utils/RecordedModel.ts"
import { savePosts } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { IMAGE } from "../../../utils/TestHttp.ts"
import { keyOfSignedUrl, StorageOutage } from "../../../utils/TestStores.ts"

const turn = Effect.fnUntraced(function*(userId: UserId, threadId: ConversationId, runId: string, content: string) {
  const events = yield* Stream.runCollect(
    yield* (yield* Ask).run(userId, {
      threadId,
      runId,
      messages: [{ id: runId, role: "user", content }],
      tools: [],
      context: []
    })
  )
  return events.flatMap((event) => event.type === "TEXT_MESSAGE_CONTENT" ? [event.delta] : [])
})

layer(TestFeatures)("Ask", (it) => {
  it.effect("a turn answered in words leaves the post to the next turn, which reads it and names the conversation", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const settings = yield* UserSettings
      const conversations = yield* Conversations
      yield* savePosts(user.id, [
        plainPost({ id: XPostId.make("501"), authorId: XUserId.make("7"), text: "Retries hide outages." })
      ])
      const conversation = yield* conversations.start(user.id, {
        surface: "web",
        subject: { _tag: "Post", postId: XPostId.make("501") }
      })
      yield* (yield* RecordedModel).record({
        to: "Do you agree?",
        rounds: [[{ text: "Partly." }]],
        title: "Retries and outages"
      })

      yield* settings.update(user.id, { models: { on: false, off: [] } })
      const off = yield* turn(user.id, conversation.id, "run-off", "Do you agree?")
      yield* settings.update(user.id, { models: { on: true, off: [] } })
      const on = yield* turn(user.id, conversation.id, "run-on", "Do you agree?")
      const thread = yield* conversations.thread(user.id, conversation.id)
      const named = yield* conversations.get(user.id, conversation.id)

      assert.deepStrictEqual([off, on], [[SAY.off], ["Partly."]])
      const asked = thread.messages.filter((message) => message.role === "user")
      assert.deepStrictEqual(asked.map((message) => message.parts.map((part) => part.type)), [
        ["text"],
        ["xPost", "text"]
      ])
      assert.include(asked[1]?.parts[0]?.type === "xPost" ? asked[1].parts[0].text : "", "Retries hide outages.")
      assert.strictEqual(named.title, "Retries and outages")
    }))

  it.effect("a turn with no words, or more than a message holds, is refused as InvalidRequest before it runs", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const ask = yield* Ask
      const conversation = yield* (yield* Conversations).start(user.id, { surface: "web" })
      const refused = (content: string) =>
        Effect.flip(ask.run(user.id, {
          threadId: conversation.id,
          runId: crypto.randomUUID(),
          messages: [{ id: "m", role: "user", content }],
          tools: [],
          context: []
        }))

      assert.deepStrictEqual(
        [yield* refused("  "), yield* refused("a".repeat(MAX_MESSAGE_LENGTH + 1))],
        [
          new InvalidRequest({ field: "messages", problem: "missing" }),
          new InvalidRequest({ field: "messages", problem: "outOfRange" })
        ]
      )
    }))

  it.effect("a screenshot while storage is down: Unavailable to upload, confirm and put, then stored once it is back", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const screenshots = yield* Screenshots
      const storage = yield* ObjectStorage
      const outage = yield* StorageOutage
      const file = { contentType: "image/png" as const, bytes: IMAGE.length }
      const down = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
        Effect.sync(() => (outage.down = true)).pipe(
          Effect.andThen(Effect.flip(effect)),
          Effect.ensuring(Effect.sync(() => (outage.down = false)))
        )
      const unavailable = new Unavailable({ dependency: "storage", retryAfterSeconds: null })

      assert.deepStrictEqual(yield* down(screenshots.upload(user.id, file)), unavailable)
      assert.deepStrictEqual(yield* down(screenshots.put(user.id, IMAGE)), unavailable)
      const upload = yield* screenshots.upload(user.id, file)
      yield* storage.put(keyOfSignedUrl(upload.url), { body: IMAGE, contentType: "image/png" })
      assert.deepStrictEqual(yield* down(screenshots.confirm(user.id, upload.mediaId)), unavailable)
      yield* screenshots.confirm(user.id, upload.mediaId)
    }))
})
