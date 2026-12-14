import { TideApi } from "@envoyos/tide-domain/Api"
import { heartbeatInterval, LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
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
        const heartbeats = Stream.tick(heartbeatInterval).pipe(
          Stream.mapEffect(() => Effect.map(DateTime.now, (at) => LiveEvent.cases.Heartbeat.make({ at })))
        )
        // Subscribed when the stream opens, and given up when the browser goes away.
        return Stream.unwrap(
          Effect.map(
            live.subscribe(user.id),
            (events) => Stream.merge(heartbeats, events)
          )
        )
      })
    })
  })
)
