import { assert, describe, layer } from "@effect/vitest"
import { Handle } from "@envoyos/tide-domain/accounts/Account"
import { Conflict, NotFound } from "@envoyos/tide-domain/Errors"
import { AccountId, XUserId } from "@envoyos/tide-domain/Ids"
import { and, eq } from "drizzle-orm"
import { ConfigProvider, Effect, Layer } from "effect"

import { AppConfig } from "../../../../src/config/AppConfig.ts"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Conversations } from "../../../../src/modules/ask/Conversations.ts"
import { AuditLog } from "../../../../src/modules/audit/AuditLog.ts"
import { Experiments } from "../../../../src/modules/experiments/Experiments.ts"
import { experiments } from "../../../../src/modules/experiments/tables.ts"
import { Memory } from "../../../../src/modules/memory/Memory.ts"
import { memory } from "../../../../src/modules/memory/tables.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { suggestions } from "../../../../src/modules/suggestions/tables.ts"
import { Users } from "../../../../src/modules/users/Users.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { ownerFixture, testClient } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const missing = AccountId.make("account_01m9d7bkw0e00800000000007z")

layer(TestFeatures)("Accounts", (it) => {
  const firstVisit = (origin: string, owner: string, seed?: boolean) =>
    Users.pipe(
      Effect.flatMap((users) => users.ensure(owner)),
      Effect.provide(
        Layer.fresh(Users.layer).pipe(
          Layer.provide(AppConfig.layer(origin, "https://mcp.os.localhost/mcp")),
          Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({ ENVOYOS_DEV_SEED: seed })))
        )
      )
    )

  it.effect("creates sample drafts once on concurrent first visits, then respects account deletion", () =>
    Effect.gen(function*() {
      const owner = crypto.randomUUID()
      const visit = firstVisit("https://tide.os.localhost:24224", owner, true)
      const [user] = yield* Effect.all([visit, visit], { concurrency: 2 })
      const accounts = yield* Accounts
      const drafts = yield* Suggestions
      const list = yield* accounts.list(user.id)

      assert.deepStrictEqual(list.map((account) => account.handle), ["tide_sample"])

      const page = yield* drafts.list(user.id, { account: list[0]!.id, statuses: ["kept"] })
      assert.deepStrictEqual(page.items.map((item) => item.kind).sort(), ["post", "post", "thread"])
      const detail = yield* drafts.get(user.id, page.items[0]!.id)
      assert.deepStrictEqual(detail.events.map((event) => event.data.kind).sort(), ["created", "kept"])

      yield* accounts.remove(user.id, list[0]!.id, testClient)
      yield* visit
      assert.deepStrictEqual(yield* accounts.list(user.id), [])
    }))

  it.effect("leaves other installations and existing local owners empty even if seeding is requested", () =>
    Effect.gen(function*() {
      const accounts = yield* Accounts
      const other = yield* firstVisit("https://tide.os.localhost.example.org", crypto.randomUUID(), true)
      assert.deepStrictEqual(yield* accounts.list(other.id), [])

      const owner = crypto.randomUUID()
      const local = yield* firstVisit("https://tide.os.localhost", owner)
      yield* firstVisit("https://tide.os.localhost", owner, true)
      assert.deepStrictEqual(yield* accounts.list(local.id), [])
    }))

  describe("create", () => {
    it.effect("an account with a role, main when none is given, not yet known to X or verified", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture

        const account = yield* accounts.create(user.id, accountInput("sample123"))

        assert.deepStrictEqual(
          {
            handle: account.handle,
            role: account.role,
            xUserId: account.xUserId,
            verifiedAt: account.verifiedAt,
            archivedAt: account.archivedAt
          },
          {
            handle: "sample123",
            role: "main",
            xUserId: null,
            verifiedAt: null,
            archivedAt: null
          }
        )
      }))

    it.effect("a handle the user has, in another case: Conflict, accountExists", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        yield* accounts.create(user.id, accountInput("sample123"))

        const error = yield* accounts.create(user.id, accountInput("Sample123")).pipe(Effect.flip)

        assert.deepStrictEqual(error, new Conflict({ reason: "accountExists" }))
      }))

    it.effect("the same handle for two users: both have it", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const first = yield* ownerFixture
        const second = yield* ownerFixture
        yield* accounts.create(first.user.id, accountInput("sample123"))

        const account = yield* accounts.create(second.user.id, accountInput("sample123"))

        assert.strictEqual(account.userId, second.user.id)
      }))

    it.effect("past the limit of active accounts (10): Conflict, accountLimit", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        yield* Effect.forEach(
          Array.from({ length: 10 }, (_, index) => `account${index}`),
          (handle) => accounts.create(user.id, accountInput(handle))
        )

        const error = yield* accounts.create(user.id, accountInput("one_more")).pipe(Effect.flip)

        assert.deepStrictEqual(error, new Conflict({ reason: "accountLimit" }))
      }))

    it.effect("an archived account doesn't count towards the limit or block its handle", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        const archived = yield* accounts.create(user.id, accountInput("sample123"))
        yield* accounts.archive(user.id, archived.id)

        const again = yield* accounts.create(user.id, accountInput("sample123"))

        assert.notStrictEqual(again.id, archived.id)
      }))
  })

  describe("update", () => {
    it.effect("changes only what it is given", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        const account = yield* accounts.create(user.id, accountInput("sample123"))

        const updated = yield* accounts.update(user.id, account.id, { role: "project" })

        assert.deepStrictEqual(
          { handle: updated.handle, colour: updated.colour, role: updated.role },
          { handle: "sample123", colour: "#3b82f6", role: "project" }
        )
      }))

    it.effect("to a handle of another active account: Conflict, accountExists", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        yield* accounts.create(user.id, accountInput("sample123"))
        const other = yield* accounts.create(user.id, accountInput("overip_zu"))

        const error = yield* accounts.update(user.id, other.id, { handle: Handle.make("SAMPLE123") }).pipe(Effect.flip)

        assert.deepStrictEqual(error, new Conflict({ reason: "accountExists" }))
      }))

    it.effect("another user's account: NotFound", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const owner = yield* ownerFixture
        const other = yield* ownerFixture
        const account = yield* accounts.create(owner.user.id, accountInput("sample123"))

        const error = yield* accounts.update(other.user.id, account.id, { role: "company" }).pipe(Effect.flip)

        assert.deepStrictEqual(error, new NotFound({ resource: "account", id: account.id }))
      }))
  })

  describe("archive and restore", () => {
    it.effect("archived accounts are listed only when asked, without the active ones, and restored", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        const account = yield* accounts.create(user.id, accountInput("sample123"))
        const kept = yield* accounts.create(user.id, accountInput("sample456"))
        yield* accounts.archive(user.id, account.id)
        const active = yield* accounts.list(user.id)
        const archived = yield* accounts.list(user.id, { archived: "only" })

        const restored = yield* accounts.restore(user.id, account.id)

        assert.deepStrictEqual(
          { active: active.map(({ id }) => id), archived: archived.map(({ id }) => id), restored: restored.archivedAt },
          { active: [kept.id], archived: [account.id], restored: null }
        )
      }))

    it.effect("archiving twice keeps the first time", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        const account = yield* accounts.create(user.id, accountInput("sample123"))
        const first = yield* accounts.archive(user.id, account.id)

        const second = yield* accounts.archive(user.id, account.id)

        assert.deepStrictEqual(second.archivedAt, first.archivedAt)
      }))

    it.effect("restoring over an active account with its handle: Conflict, accountExists", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        const archived = yield* accounts.create(user.id, accountInput("sample123"))
        yield* accounts.archive(user.id, archived.id)
        yield* accounts.create(user.id, accountInput("sample123"))

        const error = yield* accounts.restore(user.id, archived.id).pipe(Effect.flip)

        assert.deepStrictEqual(error, new Conflict({ reason: "accountExists" }))
      }))
  })

  describe("remove", () => {
    it.effect("the account is gone, logged", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        const account = yield* accounts.create(user.id, accountInput("sample123"))

        yield* accounts.remove(user.id, account.id, testClient)

        assert.deepStrictEqual(
          yield* accounts.get(user.id, account.id).pipe(Effect.flip),
          new NotFound({
            resource: "account",
            id: account.id
          })
        )
        assert.deepStrictEqual(
          (yield* (yield* AuditLog).list(user.id, { size: 1 })).items.map((event) => [event.kind, event.summary]),
          [["accountDeleted", "Deleted @sample123"]]
        )
      }))

    it.effect("rows of other accounts linked to its conversation and memory: kept, without the link", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const db = yield* Database
        const owner = { kind: "owner" } as const
        const { user } = yield* ownerFixture
        const kept = yield* accounts.create(user.id, accountInput("sample123"))
        const removed = yield* accounts.create(user.id, accountInput("sample456"))
        const conversation = yield* (yield* Conversations).start(user.id, { surface: "web", account: removed.id })
        const { suggestion } = yield* (yield* Suggestions).create(
          user.id,
          { kind: "ask", conversationId: conversation.id, model: "claude-sonnet-5-5" },
          { account: kept.id, kind: "post", draft: { kind: "post", text: "Kept from another account's chat." } },
          { dryRun: false }
        )
        const memories = yield* Memory
        const old = yield* memories.write(user.id, owner, {
          scope: "account",
          account: removed.id,
          kind: "fact",
          text: "Posts about tools.",
          source: "owner"
        })
        const newer = yield* memories.write(user.id, owner, {
          scope: "you",
          kind: "fact",
          text: "I post about tools.",
          source: "owner",
          supersedes: old.id
        })
        const experiment = yield* (yield* Experiments).start(user.id, {
          account: kept.id,
          question: "Do question hooks beat statements?",
          variable: "hook",
          arms: [{ name: "question", value: "question" }, { name: "statement", value: "statement" }]
        }, owner)
        yield* (yield* Experiments).finish(user.id, experiment.id, {
          verdict: "Questions won.",
          lesson: { scope: "account", account: removed.id, kind: "lesson", text: "Ask.", source: "outcome" }
        }, owner)

        yield* accounts.remove(user.id, removed.id, testClient)

        const userId = user.id
        const [suggestionRow] = yield* db.select({ conversationId: suggestions.conversationId }).from(suggestions)
          .where(and(eq(suggestions.userId, userId), eq(suggestions.id, suggestion.id)))
        const [memoryRow] = yield* db.select({ supersedes: memory.supersedes }).from(memory)
          .where(and(eq(memory.userId, userId), eq(memory.id, newer.id)))
        const [experimentRow] = yield* db.select({ lessonId: experiments.lessonId }).from(experiments)
          .where(and(eq(experiments.userId, userId), eq(experiments.id, experiment.id)))
        assert.deepStrictEqual(
          [suggestionRow, memoryRow, experimentRow],
          [{ conversationId: null }, { supersedes: null }, { lessonId: null }]
        )
      }))

    it.effect("an account nobody has: NotFound", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture

        assert.deepStrictEqual(
          yield* accounts.remove(user.id, missing, testClient).pipe(Effect.flip),
          new NotFound({ resource: "account", id: missing })
        )
      }))
  })

  describe("identify", () => {
    it.effect("learns X's id of the user's account with that handle, in any case", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        yield* accounts.create(user.id, accountInput("sample123"))

        const account = yield* accounts.identify(user.id, "Sample123", XUserId.make("1491562556425236645"))

        assert.strictEqual(account?.xUserId, "1491562556425236645")
      }))

    it.effect("keeps an id already known", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        yield* accounts.create(user.id, accountInput("sample123"))
        yield* accounts.identify(user.id, "sample123", XUserId.make("1491562556425236645"))

        const again = yield* accounts.identify(user.id, "sample123", XUserId.make("999"))

        assert.strictEqual(again, undefined)
        assert.strictEqual((yield* accounts.list(user.id))[0]?.xUserId, "1491562556425236645")
      }))
  })

  describe("verify", () => {
    it.effect("marks the account verified once, with one log entry", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture
        yield* accounts.create(user.id, accountInput("sample123"))
        yield* accounts.identify(user.id, "sample123", XUserId.make("1491562556425236645"))

        const first = yield* accounts.verify(user.id, XUserId.make("1491562556425236645"), testClient)
        const second = yield* accounts.verify(user.id, XUserId.make("1491562556425236645"), testClient)

        assert.isNotNull(first?.verifiedAt)
        assert.deepStrictEqual(second?.verifiedAt, first?.verifiedAt)
        assert.deepStrictEqual(
          (yield* (yield* AuditLog).list(user.id, { size: 10 })).items.filter((event) =>
            event.kind === "accountVerified"
          )
            .map((event) => event.summary),
          ["Verified @sample123"]
        )
      }))

    it.effect("nothing for an X account the user hasn't added", () =>
      Effect.gen(function*() {
        const accounts = yield* Accounts
        const { user } = yield* ownerFixture

        assert.strictEqual(yield* accounts.verify(user.id, XUserId.make("1491562556425236645"), testClient), undefined)
      }))
  })
})
