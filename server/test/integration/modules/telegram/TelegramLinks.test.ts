import { assert, layer } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { InstallationId, PrincipalId, RunId } from "@envoyos/sdk/Identifiers"
import type { Alert } from "@envoyos/sdk/Notifications"
import { SuggestionId } from "@envoyos/tide-domain/Ids"
import { PRESSED } from "@envoyos/tide-domain/telegram/Messages"
import { Day } from "@envoyos/tide-domain/time/LocalClock"
import { eq } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { fromString, toUUID } from "typeid-js"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Conversations } from "../../../../src/modules/ask/Conversations.ts"
import { Notifications } from "../../../../src/modules/notifications/Notifications.ts"
import { notificationLog } from "../../../../src/modules/notifications/tables.ts"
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

const SUGGESTION = SuggestionId.make("suggestion_01h455vb4pex5vsknk084sn02q")

layer(TestFeatures)("TelegramLinks", (it) => {
  it.effect("a command requires the current owner link, and re-pairing clears the old conversation", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const owner = PrincipalId.make(toUUID(fromString(user.id, "user")))
      const db = yield* Database
      const link = crypto.randomUUID()
      const previous = crypto.randomUUID()
      yield* db.insert(telegramThreads).values({ userId: user.id, link: previous })
      const assignment = {
        id: RunId.make(crypto.randomUUID()),
        generation: 1,
        installation: InstallationId.make(crypto.randomUUID()),
        installationRevision: 1,
        restoreGeneration: 1,
        operationKey: "key",
        inputDigest: "digest",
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
          installation: InstallationId.make(crypto.randomUUID()),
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
            return { id: crypto.randomUUID(), occurrence: crypto.randomUUID(), recordedAt: 0 }
          }),
          check: () => Effect.die("unexpected check")
        })
      )
    }))

  it.effect("lookups in one request ask Core for the link once", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const owner = PrincipalId.make(toUUID(fromString(user.id, "user")))
      const link = crypto.randomUUID()
      let asked = 0

      const found = yield* Effect.gen(function*() {
        const links = yield* TelegramLinks
        return [yield* links.ofUser(user.id), yield* links.ofChat(link), yield* links.view(user.id)]
      }).pipe(
        Effect.provide(TelegramLinks.layer),
        Effect.provideService(InstalledSession, {
          actor: { id: owner, kind: "owner", fresh: false },
          installation: InstallationId.make(crypto.randomUUID()),
          revision: 1,
          name: "Tide",
          csrf: "test",
          invoke: (op, resource) =>
            Effect.sync(() => {
              assert.deepStrictEqual([op, resource], ["telegram.commands", "link"])
              asked += 1
              return { link, linkedAt: 0 }
            }),
          check: () => Effect.die("unexpected check")
        })
      )

      assert.deepStrictEqual([found.map((each) => each !== null && each !== undefined), asked], [[true, true, true], 1])
    }))

  it.effect("open posts only the owner's preview in parts, with the buttons on the last; press reaches the button", () =>
    Effect.gen(function*() {
      const { user } = yield* ownerFixture
      const { user: other } = yield* ownerFixture
      const owner = PrincipalId.make(toUUID(fromString(user.id, "user")))
      const link = crypto.randomUUID()
      const sent: Array<typeof Alert.Type> = []
      yield* (yield* UserSettings).update(user.id, { quietHours: null })
      yield* (yield* Database).insert(notificationLog).values({
        userId: other.id,
        key: "brief:other",
        kind: "brief",
        accountId: null,
        day: Day.make("1970-01-01"),
        chatId: link,
        messageId: "receipt",
        dedupe: "alert.other",
        preview: { markdown: "Someone else's brief", actions: [] },
        sentAt: DateTime.makeUnsafe(0)
      })
      const assignment = {
        id: RunId.make(crypto.randomUUID()),
        generation: 1,
        installation: InstallationId.make(crypto.randomUUID()),
        installationRevision: 1,
        restoreGeneration: 1,
        operationKey: "key",
        inputDigest: "digest",
        owner,
        job: "telegram.command",
        version: 1,
        telegram: { link },
        traceId: null,
        parentSpanId: null,
        deadline: 60000
      }

      yield* Effect.gen(function*() {
        const markdown = "a".repeat(1200)
        const outcome = yield* (yield* Notifications).send(user.id, {
          kind: "agent",
          key: "agent:long",
          accountId: null,
          markdown,
          buttons: [{ label: "Skip", action: { _tag: "windowSkip", suggestionId: SUGGESTION } }]
        })
        assert.strictEqual(outcome._tag, "Sent")
        const dedupe = sent[0]!.dedupe
        assert.deepStrictEqual(sent.map((alert) => alert.interaction), [{ command: "open" }, undefined, undefined])

        const open = (interaction: string) =>
          runCommand({ ...assignment, input: { command: "open", text: "", interaction } })
        assert.strictEqual((yield* Effect.flip(open("alert.other")))._tag, "Forbidden")
        sent.length = 0
        yield* open(dedupe)
        const choices = sent.at(-1)?.interaction?.choices ?? []
        assert.deepStrictEqual(
          {
            parts: sent.map((alert) => alert.summary.length),
            commands: sent.map((alert) => alert.interaction?.command),
            labels: choices.map((choice) => choice.label)
          },
          {
            parts: [500, 500, 200 + 1 + "Open https://tide.os.localhost/suggestions".length],
            commands: ["ask", "ask", "press"],
            labels: ["Skip"]
          }
        )

        const press = (interaction: string, text = "") =>
          runCommand({ ...assignment, input: { command: "press", text, interaction } })
        assert.strictEqual((yield* Effect.flip(press(choices[0]!.key, "typed")))._tag, "Forbidden")
        sent.length = 0
        assert.deepStrictEqual(yield* press(choices[0]!.key), { handled: true })
        assert.include(sent.map((alert) => alert.summary).join("\n"), PRESSED.skipWhy)
      }).pipe(
        Effect.provide(Layer.fresh(Notifications.layer)),
        Effect.provide(TelegramLinks.layer),
        Effect.provide(Messenger.layer),
        Effect.provideService(InstalledSession, {
          actor: { id: owner, kind: "owner", fresh: false },
          installation: InstallationId.make(crypto.randomUUID()),
          revision: 1,
          name: "Tide",
          csrf: "test",
          invoke: (op, resource, payload) => Effect.sync(() => {
            if (op === "telegram.commands" && resource === "link") return { link, linkedAt: 0 }
            assert.strictEqual(op, "notifications.send")
            sent.push(payload as typeof Alert.Type)
            return { id: crypto.randomUUID(), occurrence: crypto.randomUUID(), recordedAt: 0 }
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
