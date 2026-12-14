import { assert, layer } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { eq } from "drizzle-orm"
import * as Effect from "effect/Effect"
import { fromString, toUUID } from "typeid-js"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Conversations } from "../../../../src/modules/ask/Conversations.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { AskChat } from "../../../../src/modules/telegram/AskChat.ts"
import { runCommand } from "../../../../src/modules/telegram/Bot.ts"
import { Messenger } from "../../../../src/modules/telegram/Messenger.ts"
import { telegramThreads } from "../../../../src/modules/telegram/tables.ts"
import { TelegramLinks } from "../../../../src/modules/telegram/TelegramLinks.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { linkedUser } from "../../../fixtures/Telegram.ts"
import { ownerFixture, testClient } from "../../../fixtures/Users.ts"
import { RecordedModel } from "../../../utils/RecordedModel.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { IMAGE } from "../../../utils/TestHttp.ts"

layer(TestFeatures)("TelegramLinks", (it) => {
  it.effect("a command requires the current owner link, and re-pairing clears the old conversation", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const owner = toUUID(fromString(user.id, "user"))
      const db = yield* Database
      const link = crypto.randomUUID()
      const previous = crypto.randomUUID()
      yield* db.insert(telegramThreads).values({ userId: user.id as `user_${string}`, link: previous })
      const assignment = {
        id: crypto.randomUUID(),
        generation: 1,
        owner,
        job: "telegram.command",
        version: 1,
        input: { command: "home", text: "" },
        traceId: null,
        parentSpanId: null,
        deadline: 60000
      }
      const messages: Array<unknown> = []
      yield* Effect.gen(function*() {
        assert.strictEqual((yield* Effect.flip(runCommand(assignment)))._tag, "Forbidden")
        assert.strictEqual(
          (yield* Effect.flip(runCommand({ ...assignment, telegram: { link: previous } })))._tag,
          "Forbidden"
        )
        assert.lengthOf(messages, 0)
        assert.deepStrictEqual(yield* runCommand({ ...assignment, telegram: { link } }), { handled: true })
        assert.lengthOf(messages, 1)
        assert.include(JSON.stringify(messages), "Open Suggestions")
        assert.lengthOf(yield* db.select().from(telegramThreads).where(eq(telegramThreads.link, previous)), 0)
        const settings = yield* UserSettings
        yield* settings.update(user.id, { models: { ...(yield* settings.get(user.id)).models, on: false } })
        yield* runCommand({ ...assignment, telegram: { link, photo: true }, input: { command: "ask", text: "" } })
        const { items } = yield* (yield* Conversations).list(user.id, {})
        assert.deepStrictEqual(items.map((item) => item.subject?._tag), ["Screenshot"])
      }).pipe(
        Effect.provide(TelegramLinks.layer),
        Effect.provide(Messenger.layer),
        Effect.provideService(InstalledSession, {
          actor: { id: owner, kind: "owner", fresh: false },
          installation: crypto.randomUUID(),
          revision: 1,
          name: "Tide",
          csrf: "test",
          invoke: (op, resource, payload) => Effect.sync(() => {
            if (op === "telegram.commands" && resource === "photo") {
              assert.isNull(payload)
              return Buffer.from(IMAGE).toString("base64")
            }
            if (op === "telegram.commands" && resource === "link") return { link, linkedAt: 0 }
            assert.strictEqual(op, "notifications.send")
            assert.strictEqual(resource, "conversation")
            messages.push(payload)
            return { id: crypto.randomUUID() }
          }),
          check: () => Effect.die("unexpected check")
        })
      )
    }))

  it.effect("deleting the account under discussion clears the conversation and keeps the linked chat", () =>
    Effect.gen(function*() {
      const { user, thread } = yield* linkedUser
      const accounts = yield* Accounts
      const account = yield* accounts.create(user.id, accountInput("writing"))
      const links = yield* TelegramLinks
      const text = "What could I write next?"
      yield* (yield* RecordedModel).record({ to: text, rounds: [[{ text: "Share a lesson." }]] })
      yield* (yield* AskChat).turn({ thread, userId: user.id, account: account.id, text })
      assert.isString((yield* links.ofUser(user.id))?.conversationId)

      yield* accounts.remove(user.id, account.id, testClient)

      const link = yield* links.ofUser(user.id)
      assert.deepStrictEqual([link?.chatId, link?.conversationId], [thread.id, null])
    }))
})
