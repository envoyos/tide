import { assert, describe, layer } from "@effect/vitest"
import { type UserId, XUserId } from "@envoyos/tide-domain/Ids"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as TestClock from "effect/testing/TestClock"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Memory } from "../../../../src/modules/memory/Memory.ts"
import { People } from "../../../../src/modules/people/People.ts"
import { PersonSummaries } from "../../../../src/modules/people/PersonSummaries.ts"
import { Database } from "../../../../src/platform/db/Database.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { circleEntry } from "../../../fixtures/Memory.ts"
import { fullPerson } from "../../../fixtures/People.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { RecordedModel } from "../../../utils/RecordedModel.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const PERSON = XUserId.make("7")
const BY = { kind: "model", job: "personSummary", model: "claude-haiku-5-5" } as const

layer(TestFeatures)("PersonSummaries", (it) => {
  // @someone in the owner's close circle, their profile captured.
  const circled = Effect.gen(function*() {
    const { user } = yield* ownerFixture
    yield* (yield* Accounts).create(user.id, accountInput("sample123"))
    yield* (yield* Memory).write(user.id, { kind: "owner" }, circleEntry(PERSON, "close"))
    yield* (yield* People).save(yield* Database, user.id, [{ user: fullPerson(), seenAt: yield* DateTime.now }])
    return user
  })
  const proposals = Effect.fnUntraced(function*(userId: UserId) {
    const page = yield* (yield* Memory).list(userId, { person: PERSON, kind: "fact", statuses: ["proposed"] })
    return page.items.map((entry) => ({
      text: entry.text,
      author: entry.author,
      evidence: entry.evidence.filter((each) => each.id?.startsWith("personSummary:") === true),
      supersedes: entry.supersedes
    }))
  })
  // The model's summary of the person, recorded, and the run that asks for it.
  const summarise = Effect.fnUntraced(function*(userId: UserId, text: string) {
    yield* (yield* RecordedModel).answer({
      job: "personSummary",
      subject: PERSON,
      value: { people: [{ xUserId: PERSON, text }] }
    })
    return yield* (yield* PersonSummaries).run(userId)
  })

  describe("run", () => {
    it.effect("proposes who they are for people in a circle, marked as from text on X", () =>
      Effect.gen(function*() {
        const user = yield* circled
        yield* (yield* RecordedModel).answer({
          job: "personSummary",
          subject: PERSON,
          value: { people: [{ xUserId: PERSON, text: "A builder in Pune who posts about tools." }] }
        })

        const proposed = yield* (yield* PersonSummaries).run(user.id)

        assert.deepStrictEqual(
          [proposed, yield* proposals(user.id)],
          [1, [{
            text: "A builder in Pune who posts about tools.",
            author: BY,
            evidence: [{ type: "stat", id: "personSummary:1970-01-01", untrusted: true }],
            supersedes: null
          }]]
        )
      }))

    it.effect("supersedes last week's proposal", () =>
      Effect.gen(function*() {
        const user = yield* circled
        const recorded = yield* RecordedModel
        const summaries = yield* PersonSummaries
        yield* recorded.answer({
          job: "personSummary",
          subject: PERSON,
          value: { people: [{ xUserId: PERSON, text: "A builder in Pune." }] }
        })
        yield* summaries.run(user.id)
        const [last] = (yield* (yield* Memory).list(user.id, { person: PERSON, statuses: ["proposed"] })).items
        yield* TestClock.adjust("7 days")
        yield* recorded.answer({
          job: "personSummary",
          subject: PERSON,
          value: { people: [{ xUserId: PERSON, text: "A builder in Pune who posts about tools." }] }
        })

        yield* summaries.run(user.id)

        assert.deepStrictEqual(yield* proposals(user.id), [{
          text: "A builder in Pune who posts about tools.",
          author: BY,
          evidence: [{ type: "stat", id: "personSummary:1970-01-08", untrusted: true }],
          supersedes: last!.id
        }])
      }))

    it.effect("skips someone whose summary the owner accepted, until their profile changes", () =>
      Effect.gen(function*() {
        const user = yield* circled
        const memory = yield* Memory
        yield* summarise(user.id, "A builder in Pune.")
        const [accepted] = (yield* memory.list(user.id, { person: PERSON, statuses: ["proposed"] })).items
        yield* memory.promote(user.id, { kind: "owner" }, accepted!.id)
        yield* TestClock.adjust("7 days")

        const unchanged = yield* summarise(user.id, "A builder in Pune.")
        yield* (yield* People).save(yield* Database, user.id, [{
          user: fullPerson({ bio: "Builds developer tools" }),
          seenAt: yield* DateTime.now
        }])
        const changed = yield* summarise(user.id, "A builder of developer tools.")

        assert.deepStrictEqual([unchanged, changed], [0, 1])
        assert.deepStrictEqual((yield* proposals(user.id)).map((entry) => entry.supersedes), [accepted!.id])
      }))

    it.effect("skips someone whose summary the owner declined", () =>
      Effect.gen(function*() {
        const user = yield* circled
        const memory = yield* Memory
        yield* summarise(user.id, "A builder in Pune.")
        const [declined] = (yield* memory.list(user.id, { person: PERSON, statuses: ["proposed"] })).items
        yield* memory.reject(user.id, { kind: "owner" }, declined!.id, undefined)
        yield* TestClock.adjust("7 days")

        assert.strictEqual(yield* summarise(user.id, "A builder in Pune."), 0)
      }))
  })
})
