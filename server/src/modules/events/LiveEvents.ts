import type { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { UserId } from "@envoyos/tide-domain/Ids"

import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as PubSub from "effect/PubSub"
import type * as Scope from "effect/Scope"
import * as Stream from "effect/Stream"

/** An event and the user it is for. */
interface Delivery {
  readonly userId: UserId
  readonly event: LiveEvent
}

// A stream that falls this far behind loses its oldest events rather than holding the server's memory: the web app
// reads everything again when it reconnects, and events only say what to read again.
const BACKLOG = 1024

/**
 * Deliver changes inside the single installed process.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class LiveEvents extends Context.Service<LiveEvents, {
  readonly publish: (userId: UserId, event: LiveEvent) => Effect.Effect<void>
  /** Subscribes now, for the scope: every event for `userId` published after this returns is in the stream. */
  readonly subscribe: (userId: UserId) => Effect.Effect<Stream.Stream<LiveEvent>, never, Scope.Scope>
}>()("@envoyos/tide-server/LiveEvents") {
  static readonly layer = Layer.effect(
    LiveEvents,
    Effect.gen(function*() {
      const hub = yield* PubSub.sliding<Delivery>(BACKLOG)

      return LiveEvents.of({
        publish: (userId, event) => Effect.asVoid(PubSub.publish(hub, { userId, event })),
        subscribe: (userId) =>
          Effect.map(PubSub.subscribe(hub), (subscription) =>
            Stream.fromSubscription(subscription).pipe(
              Stream.filter((delivery) => delivery.userId === userId),
              Stream.map((delivery) => delivery.event)
            ))
      })
    })
  )
}
