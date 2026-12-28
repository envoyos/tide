/**
 * The mock API's memory: entries the person writes in the tab, kept as saved actions (`memoryActions.ts`) after the
 * checks the server makes, and the context agents read, written by the domain's `contextOf` from the world: the brief
 * from each account's profile until memory has one, as the server falls back today.
 * @stability unstable
 * @since 0.0.1
 */
import { TideApi } from "@envoyos/tide-domain/Api"
import { ContextAnswer, MemoryChange, MemoryDetail } from "@envoyos/tide-domain/api/MemoryApi"
import { Conflict, InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import type { MemoryId } from "@envoyos/tide-domain/Ids"
import { briefOf } from "@envoyos/tide-domain/memory/Brief"
import { type BriefLine, contextOf, type ContextWorld } from "@envoyos/tide-domain/memory/Context"
import { retirement } from "@envoyos/tide-domain/memory/Promotion"
import { dayOf } from "@envoyos/tide-domain/time/LocalClock"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"

import {
  acceptMemory,
  createMemory,
  editMemory,
  encodeMemoryChanges,
  encodeMemoryInput,
  rejectMemory,
  restoreMemory,
  retireMemory
} from "../world/memoryActions.ts"
import type { World } from "../world/World.ts"
import { pageOf, requireAccount } from "./lookups.ts"
import { Preview } from "./Preview.ts"

const BRIEF_FIELDS = ["focus", "audience", "voice", "pillars", "avoid"] as const

/**
 * The memory group's handlers. Writes check an entry's status as the server does and answer `Conflict` when the change
 * isn't allowed. Context is built by the domain's `contextOf`.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const MemoryGroupLive = HttpApiBuilder.group(
  TideApi,
  "memory",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    const find = (id: MemoryId) => {
      const found = preview.world.memory.find((record) => record.entry.id === id)
      return found === undefined ? Effect.fail(new NotFound({ resource: "memory", id })) : Effect.succeed(found)
    }

    const entryOf = (id: MemoryId) => Effect.map(find(id), (record) => record.entry)

    const contextWorld = (account: World["accounts"][number] | undefined): ContextWorld => {
      const day = dayOf(preview.world.now, preview.world.settings.timeZone)
      const active = preview.world.memory.map((record) => record.entry).filter((entry) =>
        entry.status === "active" && (entry.accountId === null || entry.accountId === account?.account.id)
      )

      const profile = account?.account
      const brief = profile === undefined ? [] : BRIEF_FIELDS.flatMap((field): Array<BriefLine> => {
        const remembered = active.find((entry) => entry.kind === "brief" && entry.field === field)

        return remembered === undefined ? [] : [{ field, text: remembered.text }]
      })

      const { goal } = briefOf(active)
      const cycle = preview.world.cycles.find((each) => each.status === "finished" && each.summary !== null)

      return {
        day,
        account: profile === undefined ? null : { id: profile.id, handle: profile.handle },
        you: active.filter((entry) => entry.scope === "you" && (entry.kind === "fact" || entry.kind === "preference")),
        brief,
        facts: active.filter((entry) => entry.scope === "account" && entry.kind === "fact"),
        goal: profile === undefined || goal === null ? null : {
          followers: goal.followers,
          by: DateTime.formatIsoDateUtc(goal.by),
          now: account?.followers ?? null
        },
        cadence: null,
        rules: active.filter((entry) =>
          (entry.kind === "lesson" && entry.scope === "you") ||
          ((entry.kind === "lesson" || entry.kind === "preference") && entry.scope === "account")
        ),
        proposed: preview.world.memory.map((record) => record.entry).filter((entry) =>
          entry.status === "proposed" || (entry.status === "active" && entry.retireProposal !== null)
        ),
        examples: { rewrites: [], posts: [] },
        feedback: null,
        people: [],
        ideas: active.filter((entry) => entry.kind === "idea"),
        lastCycle: cycle?.finishedAt === null || cycle === undefined
          ? null
          : { day: DateTime.formatIsoDateUtc(cycle.finishedAt), summary: cycle.summary! }
      }
    }

    return handlers.handleAll({
      list: ({ query }) =>
        Effect.gen(function*() {
          if (query.account !== undefined) yield* requireAccount(preview.world, query.account)

          const statuses: ReadonlyArray<string> = query.status ?? ["active", "proposed"]
          const items = preview.world.memory.map((record) => record.entry).filter((entry) =>
            statuses.includes(entry.status) &&
            (query.scope === undefined || entry.scope === query.scope) &&
            (query.account === undefined || entry.accountId === query.account) &&
            (query.person === undefined || entry.xUserId === query.person) &&
            (query.post === undefined || entry.postId === query.post) &&
            (query.kind === undefined || entry.kind === query.kind) &&
            (query.field === undefined || entry.field === query.field)
          ).sort((a, b) => b.updatedAt.epochMilliseconds - a.updatedAt.epochMilliseconds)

          return pageOf(items, query)
        }),
      history: ({ query }) =>
        Effect.succeed(pageOf(
          preview.world.memory.filter(({ entry }) => query.account === undefined || entry.accountId === query.account)
            .flatMap(({ entry, events }) =>
              events.map((event) =>
                new MemoryChange({
                  event,
                  text: entry.text,
                  scope: entry.scope,
                  kind: entry.kind,
                  accountId: entry.accountId
                })
              )
            )
            .sort((a, b) => b.event.at.epochMilliseconds - a.event.at.epochMilliseconds),
          query
        )),
      context: ({ query }) =>
        Effect.gen(function*() {
          const account = query.account === undefined ? undefined : yield* requireAccount(preview.world, query.account)

          return new ContextAnswer(contextOf(contextWorld(account)))
        }),
      get: ({ params }) => Effect.map(find(params.id), (record) => new MemoryDetail(record)),
      create: ({ payload }) =>
        Effect.gen(function*() {
          if (payload.account !== undefined) yield* requireAccount(preview.world, payload.account)

          preview.act(createMemory(encodeMemoryInput(payload), Date.now()))

          return preview.world.memory[0]!.entry
        }),
      update: ({ params, payload }) =>
        Effect.gen(function*() {
          const { entry } = yield* find(params.id)
          if (entry.status === "retired") return yield* new Conflict({ reason: "statusNotAllowed" })
          if (payload.data !== undefined && payload.data._tag !== entry.field) {
            return yield* new InvalidRequest({ field: "data", problem: "invalid" })
          }

          preview.act(editMemory(entry.id, encodeMemoryChanges(payload), Date.now()))

          return yield* entryOf(entry.id)
        }),
      accept: ({ params }) =>
        Effect.gen(function*() {
          const { entry } = yield* find(params.id)
          if (entry.status !== "proposed" && (entry.status !== "active" || entry.retireProposal === null)) {
            return yield* new Conflict({ reason: "statusNotAllowed" })
          }

          preview.act(acceptMemory(entry.id, Date.now()))

          return yield* entryOf(entry.id)
        }),
      reject: ({ params, payload }) =>
        Effect.gen(function*() {
          const { entry } = yield* find(params.id)
          if (entry.status !== "proposed" && entry.retireProposal === null) {
            return yield* new Conflict({ reason: "statusNotAllowed" })
          }

          preview.act(rejectMemory(entry.id, payload.why ?? null, Date.now()))

          return yield* entryOf(entry.id)
        }),
      retire: ({ params, payload }) =>
        Effect.gen(function*() {
          const { entry } = yield* find(params.id)
          if (entry.status === "retired" || retirement(entry, "owner") !== "retire") {
            return yield* new Conflict({ reason: "statusNotAllowed" })
          }

          preview.act(retireMemory(entry.id, payload.why ?? null, Date.now()))

          return yield* entryOf(entry.id)
        }),
      restore: ({ params }) =>
        Effect.gen(function*() {
          const { entry } = yield* find(params.id)
          if (entry.status !== "retired") return yield* new Conflict({ reason: "statusNotAllowed" })

          preview.act(restoreMemory(entry.id, Date.now()))

          return yield* entryOf(entry.id)
        })
    })
  })
)
