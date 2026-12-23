import { assert, describe, layer } from "@effect/vitest"
import { Conflict, InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import * as Effect from "effect/Effect"
import { Accounts } from "../../../../src/modules/accounts/Accounts.ts"
import { Experiments } from "../../../../src/modules/experiments/Experiments.ts"
import { Memory } from "../../../../src/modules/memory/Memory.ts"
import { Suggestions } from "../../../../src/modules/suggestions/Suggestions.ts"
import { accountInput } from "../../../fixtures/Accounts.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const OWNER = { kind: "owner" } as const
const ARMS = [{ name: "question", value: "question" }, { name: "statement", value: "statement" }]

layer(TestFeatures)("Experiments", (it) => {
  describe("arms", () => {
    it.effect("balances arms across a cycle's creates: the one that would lead by two names the other arm", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const account = yield* (yield* Accounts).create(user.id, accountInput("me"))
        const experiment = yield* (yield* Experiments).start(user.id, {
          account: account.id,
          question: "Do question hooks beat statements?",
          variable: "hook",
          arms: ARMS
        }, OWNER)
        const suggestions = yield* Suggestions
        const create = (arm: string) =>
          suggestions.create(
            user.id,
            OWNER,
            {
              account: account.id,
              kind: "post",
              draft: { kind: "post", text: `A ${arm} post` },
              experiment: { id: experiment.id, arm }
            },
            { dryRun: false }
          ).pipe(Effect.map(() => "created"), Effect.catchTag("InvalidRequest", Effect.succeed))

        const outcomes = [
          yield* create("question"),
          yield* create("question"),
          yield* create("statement"),
          yield* create("statement"),
          yield* create("statement")
        ]
        const { state } = yield* (yield* Experiments).get(user.id, experiment.id)

        assert.deepStrictEqual(outcomes, [
          "created",
          new InvalidRequest({ field: "experiment.arm", problem: "notAllowed", expected: "statement" }),
          "created",
          "created",
          new InvalidRequest({ field: "experiment.arm", problem: "notAllowed", expected: "question" })
        ])
        assert.deepStrictEqual(state.arms.map((arm) => [arm.name, arm.open]), [["question", 1], ["statement", 2]])
      }))
  })

  describe("closing", () => {
    it.effect("of two finishes at once, one closes the experiment and writes its lesson", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const experiments = yield* Experiments
        const account = yield* (yield* Accounts).create(user.id, accountInput("me"))
        const experiment = yield* experiments.start(user.id, {
          account: account.id,
          question: "Do question hooks beat statements?",
          variable: "hook",
          arms: ARMS
        }, OWNER)
        const finish = experiments.finish(user.id, experiment.id, {
          verdict: "Questions win.",
          lesson: { scope: "account", kind: "lesson", account: account.id, text: "Ask a question.", source: "outcome" }
        }, OWNER).pipe(
          Effect.map(({ experiment }) => experiment.lessonId !== null),
          Effect.catchTag("Conflict", Effect.succeed)
        )

        const outcomes = yield* Effect.all([finish, finish], { concurrency: "unbounded" })
        const lessons = yield* (yield* Memory).list(user.id, { statuses: ["active", "proposed", "retired"] })

        assert.sameDeepMembers(outcomes, [true, new Conflict({ reason: "statusNotAllowed" })])
        assert.deepStrictEqual(lessons.items.map((entry) => entry.text), ["Ask a question."])
      }))

    it.effect("a second start on the account is Conflict naming the running one", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const experiments = yield* Experiments
        const account = yield* (yield* Accounts).create(user.id, accountInput("me"))
        const input = {
          account: account.id,
          question: "Do question hooks beat statements?",
          variable: "hook" as const,
          arms: ARMS
        }
        const running = yield* experiments.start(user.id, input, OWNER)

        const again = yield* experiments.start(user.id, input, OWNER).pipe(Effect.flip)

        assert.deepStrictEqual(again, new Conflict({ reason: "experimentRunning", existingId: running.id }))
      }))

    it.effect("an archived account starts none", () =>
      Effect.gen(function*() {
        const { user } = yield* ownerFixture
        const accounts = yield* Accounts
        const account = yield* accounts.create(user.id, accountInput("me"))
        yield* accounts.archive(user.id, account.id)

        const started = yield* (yield* Experiments).start(user.id, {
          account: account.id,
          question: "Do question hooks beat statements?",
          variable: "hook",
          arms: ARMS
        }, OWNER).pipe(Effect.flip)

        assert.deepStrictEqual(started, new NotFound({ resource: "account", id: account.id }))
      }))
  })
})
