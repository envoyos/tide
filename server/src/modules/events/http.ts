import { InstalledSession } from "@envoyos/runtime/Installed"
import { TideApi } from "@envoyos/tide-domain/Api"
import { Forbidden } from "@envoyos/tide-domain/Errors"
import { heartbeatInterval, LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import * as Option from "effect/Option"
import * as Stream from "effect/Stream"
import { requireSession } from "../auth/Authentication.ts"
import { LiveEvents } from "./LiveEvents.ts"

/**
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const EventsHandlers = HttpApiBuilder.group(
  TideApi,
  "events",
  Effect.fn(function*(handlers) {
    const live = yield* LiveEvents

    return handlers.handleAll({
      watch: Effect.fn(function*() {
        const { user } = yield* requireSession
        const session = yield* Effect.serviceOption(InstalledSession)
        if (Option.isNone(session)) return yield* new Forbidden({ reason: "sessionRequired" })
        const heartbeats = Stream.tick(heartbeatInterval).pipe(
          Stream.mapEffect(() => Effect.map(DateTime.now, (at) => LiveEvent.cases.Heartbeat.make({ at })))
        )
        // When the changes end, so does the response, and the browser reconnects.
        return Stream.merge(
          heartbeats,
          live.watch(user.id).pipe(Stream.provideService(InstalledSession, session.value)),
          { haltStrategy: "right" }
        )
      })
    })
  })
)
