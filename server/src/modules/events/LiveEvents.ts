import type { InstalledSession } from "@envoyos/runtime/Installed"
import * as Live from "@envoyos/runtime/Live"
import { LiveChange, LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { UserId } from "@envoyos/tide-domain/Ids"
import { eq, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Result from "effect/Result"
import * as Schema from "effect/Schema"
import * as Stream from "effect/Stream"

import { Database } from "../../platform/db/Database.ts"
import { liveRevisions } from "./tables.ts"

const APP = "tide"

// Every change names the owner's whole workspace, so one stream serves every screen.
const WORKSPACE = "workspace"

// Any operation the owner holds will do: the stream only says what to read again, and each read checks its own grant.
const OPERATION = "trial.read"

/**
 * The live topics the release declares. Core live hints may only name declared topics.
 *
 * @stability unstable
 * @category constants
 * @since 0.1.0
 */
export const topics = LiveChange.literals.map((name) => ({ name, version: 1, resource: WORKSPACE, fields: [] }))

const isChange = Schema.is(LiveChange)

/**
 * Wake the owner's open views through Core live hints. A change made in this process arrives as what changed; one made
 * in another process arrives as a `Refresh` once the stream next reads the revision, within a minute.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class LiveEvents extends Context.Service<LiveEvents, {
  /** Call after the change commits. */
  readonly publish: (userId: UserId, change: LiveChange) => Effect.Effect<void>
  /** Opens with a `Refresh`, and ends when the owner loses access or Core can't answer: the client reconnects. */
  readonly watch: (userId: UserId) => Stream.Stream<LiveEvent, never, InstalledSession>
}>()("@envoyos/tide-server/LiveEvents") {
  static readonly layer = Layer.effect(
    LiveEvents,
    Effect.gen(function*() {
      const db = yield* Database
      const live = Live.make({ id: APP, events: topics })

      const publish = Effect.fn("LiveEvents.publish")(
        function*(userId: UserId, change: LiveChange) {
          const [row] = yield* db.insert(liveRevisions).values({ userId, revision: 1 }).onConflictDoUpdate({
            target: liveRevisions.userId,
            set: { revision: sql`${liveRevisions.revision} + 1` }
          }).returning({ revision: liveRevisions.revision })
          yield* live.publish({ app: APP, kind: WORKSPACE, id: userId, revision: row!.revision }, change).pipe(
            Effect.orDie
          )
        },
        // The change itself has committed. A lost wake-up costs only the views' freshness until they read again.
        Effect.catchCause((cause) => Effect.logWarning("Live change not published", cause))
      )

      const watch = (userId: UserId) =>
        live.subscribe(
          { app: APP, kind: WORKSPACE, id: userId },
          OPERATION,
          db.select({ revision: liveRevisions.revision }).from(liveRevisions).where(eq(liveRevisions.userId, userId))
            .pipe(Effect.map(([row]) => row?.revision ?? 0))
        ).pipe(
          Stream.filterMap((message) =>
            "revoked" in message
              ? Result.failVoid
              : Result.succeed(
                "refresh" in message || !isChange(message.name)
                  ? LiveEvent.cases.Refresh.make({})
                  : LiveEvent.cases.Changed.make({ change: message.name })
              )
          ),
          Stream.catchCause((cause) =>
            Stream.fromEffect(Effect.logWarning("Live stream closed", cause)).pipe(Stream.drain)
          )
        )

      return LiveEvents.of({ publish, watch })
    })
  )
}
