/**
 * The mock API's middleware and its system, session and live event groups, which follow the panel's live stream mode.
 * @stability unstable
 * @since 0.0.1
 */
import { TideApi } from "@envoyos/tide-domain/Api"
import { SignedIn } from "@envoyos/tide-domain/api/AuthApi"
import { ServerVersion } from "@envoyos/tide-domain/api/SystemApi"
import { Authentication, CurrentUser, SESSION_SCOPES } from "@envoyos/tide-domain/Auth"
import { ContractCheck, DefectReporting, MalformedIds, RequestLimits } from "@envoyos/tide-domain/Contract"
import { ContractVersion } from "@envoyos/tide-domain/ContractVersion"
import { ClientOutdated, Unauthenticated } from "@envoyos/tide-domain/Errors"
import { heartbeatInterval, LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import * as Layer from "effect/Layer"
import * as Queue from "effect/Queue"
import * as Stream from "effect/Stream"

import { Preview } from "./Preview.ts"

const via = { _tag: "Session" as const, fresh: true }

/**
 * The middleware the API declares. Outdated in the panel answers every request with `ClientOutdated`, signed out
 * answers with `Unauthenticated`, and the other checks pass every request.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const MiddlewareLive = Layer.mergeAll(
  Layer.effect(
    ContractCheck,
    Effect.gen(function*() {
      const preview = yield* Preview

      // Read the mode on each request: the router wraps each handler once, when it is built.
      return ContractCheck.of((httpEffect) =>
        Effect.gen(function*() {
          if (preview.settings.live === "outdated") {
            return yield* new ClientOutdated({ serverVersion: ContractVersion + 1 })
          }
          return yield* httpEffect
        })
      )
    })
  ),
  Layer.succeed(DefectReporting, (httpEffect) => httpEffect),
  Layer.succeed(MalformedIds, (httpEffect) => httpEffect),
  Layer.succeed(RequestLimits, (httpEffect) => httpEffect),
  Layer.effect(
    Authentication,
    Effect.gen(function*() {
      const preview = yield* Preview
      const signedIn = <A, E, R>(httpEffect: Effect.Effect<A, E, R>) =>
        preview.settings.live === "signedOut" ?
          Effect.fail(new Unauthenticated()) :
          Effect.provideService(httpEffect, CurrentUser, { id: preview.world.user.id, scopes: SESSION_SCOPES, via })

      return Authentication.of({ session: signedIn, device: signedIn })
    })
  )
)

/**
 * The system group's handler: version `preview`, the current contract and the tab's clock.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const SystemHandlers = HttpApiBuilder.group(
  TideApi,
  "system",
  (handlers) =>
    handlers.handle("version", () =>
      Effect.map(
        DateTime.now,
        (serverTime) => new ServerVersion({ version: "preview", contract: ContractVersion, serverTime })
      ))
)

/**
 * The session group's handler: the world's user, signed in by session.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const SessionHandlers = HttpApiBuilder.group(
  TideApi,
  "session",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handleAll({
      current: () =>
        Effect.sync(() => new SignedIn({ user: preview.world.user, scopes: SESSION_SCOPES, via: "session" }))
    })
  })
)

/**
 * The live events group's handler. Each stream opens with a Refresh, then carries the store's events and a heartbeat
 * until the panel bounces it. A dropped stream ends at once.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const EventsHandlers = HttpApiBuilder.group(
  TideApi,
  "events",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handleAll({
      // The store's events and a heartbeat, until the panel bounces the stream (the app reconnects and reads again)
      // or drops it for good.
      watch: () =>
        Effect.sync(() => {
          const events = Stream.callback<LiveEvent>((queue) =>
            Effect.acquireRelease(
              Effect.sync(() => {
                if (preview.settings.live === "dropped") {
                  Queue.endUnsafe(queue)
                  return undefined
                }

                return preview.onLive((event) => {
                  if (event === "bounce") Queue.endUnsafe(queue)
                  else Queue.offerUnsafe(queue, event)
                })
              }),
              (unsubscribe) => Effect.sync(() => unsubscribe?.())
            )
          )

          const heartbeats = Stream.tick(heartbeatInterval).pipe(
            Stream.mapEffect(() => Effect.map(DateTime.now, (at) => LiveEvent.cases.Heartbeat.make({ at })))
          )

          // Like the server's, each stream opens with a Refresh.
          return Stream.merge(Stream.concat(Stream.succeed(LiveEvent.cases.Refresh.make({})), events), heartbeats, {
            haltStrategy: "left"
          })
        })
    })
  })
)
