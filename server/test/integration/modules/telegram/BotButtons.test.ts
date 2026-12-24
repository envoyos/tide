import { assert, layer } from "@effect/vitest"
import { DeviceId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import * as Chat from "effect/chat/Chat"
import * as ChatTest from "effect/chat/ChatTest"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { SqlClient } from "effect/sql"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Memory } from "../../../../src/modules/memory/Memory.ts"
import { People } from "../../../../src/modules/people/People.ts"
import { PeopleStats } from "../../../../src/modules/people/PeopleStats.ts"
import { Posting } from "../../../../src/modules/suggestions/Posting.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { BotInteractionsLive } from "../../../../src/modules/telegram/Bot.ts"
import { TelegramActions } from "../../../../src/modules/telegram/TelegramActions.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { useBudget } from "../../../fixtures/Budgets.ts"
import { fullPerson } from "../../../fixtures/People.ts"
import { plainPost } from "../../../fixtures/Posts.ts"
import { botSays, linkedUser, LINKER, scheduledPost } from "../../../fixtures/Telegram.ts"
import { savePosts } from "../../../utils/TestCaptures.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"
import { asSuperuser } from "../../../utils/TestStores.ts"

layer(BotInteractionsLive.pipe(Layer.provideMerge(TestFeatures)))("Telegram remote", (it) => {
  it.effect("/waiting offers a reply for the person waiting on this account", () =>
    Effect.gen(function*() {
      const { thread, user } = yield* linkedUser
      const chat = yield* ChatTest.ChatTest
      const accounts = yield* Accounts
      yield* accounts.create(user.id, accountInput("me"))
      const me = XUserId.make("100")
      const account = yield* accounts.identify(user.id, "me", me)
      const ana = fullPerson({ id: XUserId.make("201"), handle: "ana" })
      yield* (yield* People).save(yield* Database, user.id, [{ user: ana, seenAt: yield* DateTime.now }])
      yield* savePosts(user.id, [
        plainPost({
          id: XPostId.make("111"),
          authorId: ana.id,
          conversationId: XPostId.make("111"),
          replyTo: { postId: XPostId.make("1"), userId: me, handle: "me" },
          createdAt: DateTime.makeUnsafe(-86400000)
        })
      ])
      yield* (yield* PeopleStats).refresh(user.id, account!.id)

      const reply = yield* chat.interact(yield* chat.command(thread, "waiting", { userId: LINKER }))

      assert.deepStrictEqual(
        reply._tag === "Respond"
          ? [reply.markdown, reply.actions?.map((button) => button._tag === "Button" ? button.label : null)]
          : null,
        ["**Waiting for an answer**\n\n1. @ana on @me, 1 day", ["1. Reply to @ana"]]
      )
    }))

  it.effect("/memory lets the linked owner accept a proposal", () =>
    Effect.gen(function*() {
      const { thread, user } = yield* linkedUser
      const memory = yield* Memory
      const chat = yield* ChatTest.ChatTest
      const lesson = yield* memory.write(
        user.id,
        { kind: "cycle", deviceId: DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69") },
        { scope: "you", kind: "lesson", text: "Keep it short.", source: "outcome" }
      )
      const reply = yield* chat.interact(yield* chat.command(thread, "memory", { userId: LINKER }))
      assert.strictEqual(reply._tag, "Respond")
      if (reply._tag !== "Respond") return
      const posted = yield* (yield* Chat.Chat).post(thread, reply)

      yield* chat.interact(yield* chat.click(posted.id, "ma", { userId: LINKER }))

      assert.strictEqual((yield* memory.get(user.id, lesson.id)).entry.status, "active")
      assert.strictEqual(
        (yield* chat.messages(thread)).at(-1)?.text,
        "Saved to memory.\n\nNo memory proposals are waiting."
      )
    }))

  it.effect("/spend shows the day's job cost with both caps", () =>
    Effect.gen(function*() {
      const { thread, user } = yield* linkedUser
      const chat = yield* ChatTest.ChatTest
      yield* useBudget(user.id, 8_000_000)

      const reply = yield* chat.interact(yield* chat.command(thread, "spend", { userId: LINKER }))

      assert.deepStrictEqual(
        reply,
        botSays("**AI spend**\n\nToday $3.00 of $8.00. This month $3.00 of $150.00.\n\n- drafting: $3.00")
      )
    }))

  it.effect("Yes links an unsure post and a delayed No cannot unpost it", () =>
    Effect.gen(function*() {
      const { thread, user } = yield* linkedUser
      const chat = yield* ChatTest.ChatTest
      const actions = yield* TelegramActions
      const { suggestion } = yield* scheduledPost(user.id, "A new post", DateTime.makeUnsafe(60000))
      yield* (yield* Accounts).identify(user.id, "sample123", XUserId.make("2"))
      const postId = XPostId.make("123")
      yield* savePosts(user.id, [plainPost({ id: postId, createdAt: yield* DateTime.now })])
      yield* (yield* Posting).markUnsure(user.id, suggestion.id, [{ postId, similarity: 0.8 }])
      const message = yield* (yield* Chat.Chat).post(thread, {
        markdown: "Is this the post?",
        actions: [
          yield* actions.button(user.id, { _tag: "matchYes", suggestionId: suggestion.id, postId }, "Yes"),
          yield* actions.button(user.id, { _tag: "matchNo", suggestionId: suggestion.id, postId }, "No")
        ]
      })
      const no = yield* chat.click(message.id, "mn", { userId: LINKER })

      yield* chat.interact(yield* chat.click(message.id, "my", { userId: LINKER }))
      yield* chat.interact(no)

      const { suggestion: posted } = yield* (yield* Suggestions).get(user.id, suggestion.id)
      assert.deepStrictEqual([posted.status, posted.postedPostId], ["posted", "123"])
    }))

  it.effect("Keep saves an open window's suggestion", () =>
    Effect.gen(function*() {
      const { thread, user } = yield* linkedUser
      const chat = yield* ChatTest.ChatTest
      const suggestions = yield* Suggestions
      const account = yield* (yield* Accounts).create(user.id, accountInput("me"))
      const targetPostId = XPostId.make("456")
      yield* savePosts(user.id, [plainPost({ id: targetPostId, createdAt: yield* DateTime.now })])
      const { suggestion } = yield* suggestions.create(
        user.id,
        { kind: "owner" },
        { account: account.id, kind: "reply", targetPostId, draft: { kind: "reply", angle: "What did you learn?" } },
        { dryRun: false }
      )
      const button = yield* (yield* TelegramActions).button(
        user.id,
        { _tag: "windowKeep", suggestionId: suggestion.id },
        "Keep",
        { windowEnds: suggestion.expiresAt }
      )
      const message = yield* (yield* Chat.Chat).post(thread, { markdown: "Reply now", actions: [button] })

      yield* chat.interact(yield* chat.click(message.id, "wk", { userId: LINKER }))

      assert.strictEqual((yield* suggestions.get(user.id, suggestion.id)).suggestion.status, "kept")
    }))

  it.effect("a Keep that fails stays pressable", () =>
    Effect.gen(function*() {
      const { thread, user } = yield* linkedUser
      const chat = yield* ChatTest.ChatTest
      const sql = yield* SqlClient.SqlClient
      const suggestions = yield* Suggestions
      const account = yield* (yield* Accounts).create(user.id, accountInput("me"))
      const targetPostId = XPostId.make("4200061")
      yield* savePosts(user.id, [plainPost({ id: targetPostId, createdAt: yield* DateTime.now })])
      const { suggestion } = yield* suggestions.create(
        user.id,
        { kind: "owner" },
        { account: account.id, kind: "reply", targetPostId, draft: { kind: "reply", angle: "What broke?" } },
        { dryRun: false }
      )
      const button = yield* (yield* TelegramActions).button(
        user.id,
        { _tag: "windowKeep", suggestionId: suggestion.id },
        "Keep",
        { windowEnds: suggestion.expiresAt }
      )
      const message = yield* (yield* Chat.Chat).post(thread, { markdown: "Reply now", actions: [button] })
      // The database refuses updates to this one suggestion, as an outage would. Other tests share the table.
      const trigger = sql.literal("fail_" + suggestion.id)
      // Triggers need more than the app role may do; the button still runs as `app`.
      yield* asSuperuser((owner) =>
        Effect.gen(function*() {
          yield* owner`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'outage'; END $$`
          yield* owner`CREATE TRIGGER ${trigger} BEFORE UPDATE ON suggestions FOR EACH ROW
            WHEN (OLD.target_post_id = '4200061') EXECUTE FUNCTION ${trigger}()`
        })
      )

      yield* chat.interact(yield* chat.click(message.id, "wk", { userId: LINKER })).pipe(
        Effect.ensuring(asSuperuser((owner) => owner`DROP FUNCTION ${trigger}() CASCADE`).pipe(Effect.orDie))
      )
      yield* chat.interact(yield* chat.click(message.id, "wk", { userId: LINKER }))

      assert.deepStrictEqual(
        [
          (yield* chat.messages(thread)).map((sent) => sent.text),
          (yield* suggestions.get(user.id, suggestion.id)).suggestion.status
        ],
        [["Kept in Suggestions.", "That didn't go through. Try the button again in a moment."], "kept"]
      )
    }))
})
