/**
 * Resolve installed roles on the current request or worker lease.
 * @stability unstable
 * @since 0.0.1
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import { services } from "@envoyos/runtime/Services"
import { Intelligence, type Usage } from "@envoyos/sdk/Intelligence"
import type { SpendRow } from "@envoyos/tide-domain/api/ModelsApi"
import { ModelsOff } from "@envoyos/tide-domain/Errors"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { Day } from "@envoyos/tide-domain/time/LocalClock"
import { Context, Effect, Layer, Option, Schedule, Stream } from "effect"
import { AiError, type LanguageModel } from "effect/ai"
import { randomUUID } from "node:crypto"
import { capabilities } from "../Capabilities.ts"

import { CallKey, gateway } from "./Gateway.ts"

/**
 * Drafting effort: `medium` for Ask, `low` for one-shot drafts.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Effort = "low" | "medium"

/**
 * A model and the layer that runs it.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Model {
  readonly id: string
  readonly layer: Layer.Layer<LanguageModel.LanguageModel>
}

// Never retry a transport error after dispatch. The previous attempt may already be billable. A rate limit comes before
// dispatch, and each retry reuses the call's key so the host can deduplicate it.
function retryable(error: unknown) {
  return AiError.isAiError(error) && error.reason._tag === "RateLimitError"
}

// Three tries in all, about half a second then a second apart, spread so retries from many calls don't line up.
const retries = Schedule.exponential("500 millis").pipe(Schedule.jittered, Schedule.upTo({ times: 2 }))

const OFF = "Assign a compatible model to this role in Console."

/**
 * Tide uses drafting for Ask and drafts and classification for small jobs.
 * Retries stop once the first part reaches the client.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export interface ActiveModels {
  readonly windows?: Pick<typeof Usage.Type, "day" | "month">
  readonly draftModel: string
  readonly smallModel: string
  readonly drafting: boolean
  readonly classification: boolean
  readonly paused: boolean
  readonly on: boolean
  /** Drafting streams; retried only while nothing has streamed. */
  readonly draft: <A, E, R>(
    stream: Stream.Stream<A, E, R>
  ) => Stream.Stream<A, E | AiError.AiError | ModelsOff, Exclude<R, LanguageModel.LanguageModel>>
  /** One drafting call: drift triage, the fallback refresh, and with `low` effort, reply-window drafts. */
  readonly draftOnce: <A, E, R>(
    effect: Effect.Effect<A, E, R>,
    options?: { readonly effort?: Effort }
  ) => Effect.Effect<A, E | AiError.AiError | ModelsOff, Exclude<R, LanguageModel.LanguageModel>>
  /** One classification call. */
  readonly small: <A, E, R>(
    effect: Effect.Effect<A, E, R>
  ) => Effect.Effect<A, E | AiError.AiError | ModelsOff, Exclude<R, LanguageModel.LanguageModel>>
}

// The models one job or turn resolved, shared by every call inside it.
const Pinned = Context.Reference<
  { readonly userId: UserId; readonly models: Effect.Effect<ActiveModels> } | undefined
>("@envoyos/tide-server/Models/Pinned", { defaultValue: () => undefined })

/**
 * Resolve provider changes at the start of each turn without switching models mid-stream.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Models extends Context.Service<
  Models,
  ActiveModels & {
    readonly current?: (userId: UserId) => Effect.Effect<ActiveModels>
    readonly history?: (userId: UserId, days: number) => Effect.Effect<ReadonlyArray<SpendRow>>
  }
>()(
  "@envoyos/tide-server/Models"
) {
  /** The models on three layers: drafting at medium and low effort, and classification. */
  static readonly make = (models: {
    readonly draft?: Model | undefined
    readonly draftLow?: Model | undefined
    readonly small?: Model | undefined
  }): Models["Service"] => {
    const once = (layer: Model["layer"]) => <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.suspend(() =>
        effect.pipe(
          Effect.retry(retries.pipe(Schedule.while(({ input }) => retryable(input)))),
          Effect.provide(layer),
          Effect.provideService(CallKey, randomUUID())
        )
      )
    const { draft, draftLow, small } = models
    return Models.of({
      ...Models.off,
      draftModel: draft?.id ?? "drafting",
      smallModel: small?.id ?? "classification",
      drafting: !!draft,
      classification: !!small,
      on: !!draft || !!small,
      draft: !draft ? Models.off.draft : (stream) =>
        Stream.suspend(() => {
          // Once a part has reached the client, a retry would repeat it: only a stream that sent nothing is retried.
          let streamed = false
          return stream.pipe(
            Stream.tap(() => Effect.sync(() => (streamed = true))),
            Stream.retry(retries.pipe(Schedule.while(({ input }) => !streamed && retryable(input)))),
            Stream.provide(draft.layer),
            Stream.provideService(CallKey, randomUUID())
          )
        }),
      draftOnce: !draft ?
        Models.off.draftOnce :
        (effect, options) => once(options?.effort === "low" && draftLow ? draftLow.layer : draft.layer)(effect),
      small: small ? once(small.layer) : Models.off.small
    })
  }

  /**
   * Runs `effect` as one job or turn: the first model call in it reads the assignments and budget windows, and every
   * later call reuses them. Core still enforces the caps on each call, so a job that crosses one meanwhile is refused.
   */
  static readonly pin = <A, E, R>(routing: Models["Service"], userId: UserId, effect: Effect.Effect<A, E, R>) =>
    Effect.gen(function*() {
      const models = yield* Effect.cached(routing.current ? routing.current(userId) : Effect.succeed(routing))
      return yield* Effect.provideService(effect, Pinned, { userId, models })
    })

  /** The models of the current {@link Models.pin}, or resolved now outside one. */
  static readonly active = Effect.fnUntraced(function*(routing: Models["Service"], userId: UserId) {
    const pinned = yield* Pinned
    if (pinned?.userId === userId) return yield* pinned.models
    return routing.current ? yield* routing.current(userId) : routing
  })

  static readonly off = Models.of({
    draftModel: "drafting",
    smallModel: "classification",
    on: false,
    drafting: false,
    classification: false,
    paused: false,
    draft: () => Stream.fail(new ModelsOff({ message: OFF })),
    draftOnce: () => Effect.fail(new ModelsOff({ message: OFF })),
    small: () => Effect.fail(new ModelsOff({ message: OFF }))
  })

  static readonly layer = Layer.sync(Models, () => {
    const resolve = Effect.gen(function*() {
      const provided = yield* Effect.serviceOption(Intelligence)
      if (Option.isSome(provided)) return provided.value

      const session = yield* Effect.serviceOption(InstalledSession)
      if (Option.isNone(session) || session.value.grant || session.value.actor.kind !== "owner") return

      return yield* Effect.service(Intelligence).pipe(
        Effect.provide(services),
        Effect.provideService(InstalledSession, session.value)
      )
    })

    const reports = Effect.fnUntraced(function*(service: Intelligence["Service"], days: number) {
      return yield* Effect.forEach(["drafting", "classification"], (role) =>
        service.usage(role, days).pipe(
          Effect.map((usage) => ({ ...usage, role })),
          Effect.catch((error) => Effect.gen(function*() {
            yield* Effect.annotateCurrentSpan("tide." + role + ".unavailable", error.reason)
            return undefined
          }))
        ), { concurrency: 2 })
    })

    const current = Effect.gen(function*() {
      const service = yield* resolve
      if (!service) return Models.off

      const [draft, small] = yield* reports(service, 0)
      const windows = draft ?? small
      capabilities.ai = !windows ? "unavailable" : draft?.assignment || small?.assignment ? "available" : "disabled"
      if (!windows) return Models.off

      return {
        ...Models.make({
          draft: draft?.model && draft.assignment
            ? { id: draft.model, layer: gateway(service, draft.role, draft.assignment) }
            : undefined,
          small: small?.model && small.assignment
            ? { id: small.model, layer: gateway(service, small.role, small.assignment) }
            : undefined
        }),
        windows,
        paused: windows.day.paused || windows.month.paused
      }
    })

    return Models.of({
      ...Models.off,
      on: true,
      current: () => current,
      history: Effect.fn("Models.history")(function*(_userId, days) {
        const service = yield* resolve
        if (!service) return []

        const results = yield* reports(service, days)

        return results.flatMap((report) =>
          report ? report.history.map((row) => ({ ...row, day: Day.make(row.day), role: report.role })) : []
        )
          .sort((left, right) => right.day.localeCompare(left.day))
      }),
      draft: (stream) => Stream.unwrap(Effect.map(current, (models) => models.draft(stream))),
      draftOnce: (effect, options) => Effect.flatMap(current, (models) => models.draftOnce(effect, options)),
      small: (effect) => Effect.flatMap(current, (models) => models.small(effect))
    })
  })

  static readonly layerOff = Layer.succeed(Models, Models.off)
}
