// The live stream (`GET /tide/events`): while signed-in pages are open, the server says what changed and the atoms that
// show it read again. Events are a wake-up, not the record: on each Refresh, sent when a stream reopens or may have
// missed a change, every query tagged `live` reads again.
import { ClientOutdated, Unauthenticated } from "@envoyos/tide-domain/Errors"
import { heartbeatInterval, type LiveChange, type LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import * as Data from "effect/Data"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"
import * as Reactivity from "effect/reactivity/Reactivity"
import * as Schedule from "effect/Schedule"
import * as Stream from "effect/Stream"
import {
  accountsReactivityKey,
  cyclesReactivityKey,
  devicesReactivityKey,
  libraryReactivityKey,
  liveReactivityKey,
  memoryReactivityKey,
  peopleReactivityKey,
  planReactivityKey,
  sessionReactivityKey,
  suggestionsReactivityKey,
  TideApiClient
} from "./api/client.ts"

/**
 * The stream's state, for whatever shows it: `outdated` means this build must reload, `signedOut` that the session
 * ended (the stream needs one).
 */
export type Connection = "connecting" | "live" | "reconnecting" | "outdated" | "signedOut"

export const connectionAtom = Atom.make<Connection>("connecting")

/** The stream ended or went silent (a deploy, a restart, a dead proxy): treated as a dropped connection. */
class StreamClosed extends Data.TaggedError("StreamClosed") {}

/** What each change makes the screens read again. */
const keysOf = (change: LiveChange): ReadonlyArray<string> => {
  switch (change) {
    case "device.paired":
      return [devicesReactivityKey]
    case "memory.changed":
      return [memoryReactivityKey]
    // A cycle writes suggestions, so they read the cycles again too: Home's header shows the last one.
    case "suggestion.created":
    case "suggestion.changed":
    case "reminder.sent":
      return [suggestionsReactivityKey, planReactivityKey, cyclesReactivityKey]
    case "suggestion.posted":
      return [suggestionsReactivityKey, planReactivityKey, accountsReactivityKey]
    // People read again only when who stands where or waits changed, not on every page the extension parses.
    case "capture.parsed":
      return [accountsReactivityKey, suggestionsReactivityKey, planReactivityKey, libraryReactivityKey]
    case "waiting.changed":
    case "people.changed":
      return [peopleReactivityKey]
    // A window comes with its suggestion: Home's windows and list both read again.
    case "window.opened":
      return [suggestionsReactivityKey]
  }
}

// 1s, 2s, 4s… between attempts, never more than 30s.
const reconnectSchedule = Schedule.min([Schedule.exponential("1 second"), Schedule.spaced("30 seconds")])

/**
 * The latest live event. Mount it while signed-in pages show: it connects, reads again what each event changed, and
 * reconnects with backoff (then reads every `live` query again). A session that ended or a build the server no longer
 * speaks to stops it, and `connectionAtom` says which.
 */
export const liveEventAtom = TideApiClient.runtime.atom((get) => {
  // Every stream opens with a Refresh. The page has just read everything on the first one, so only later ones count.
  let opened = false
  const setConnection = (connection: Connection) => Effect.sync(() => get.set(connectionAtom, connection))
  const keysFor = (event: LiveEvent): ReadonlyArray<string> => {
    switch (event._tag) {
      case "Heartbeat":
        return []
      case "Refresh": {
        const first = !opened
        opened = true
        return first ? [] : [liveReactivityKey]
      }
      case "Changed":
        return keysOf(event.change)
    }
  }

  return Stream.unwrap(TideApiClient.use((client) => client.events.watch())).pipe(
    Stream.tap((event) => Effect.andThen(setConnection("live"), Reactivity.invalidate(keysFor(event)))),
    Stream.timeoutOrElse({
      duration: Duration.times(heartbeatInterval, 3),
      orElse: () => Stream.fail(new StreamClosed())
    }),
    Stream.concat(Stream.fail(new StreamClosed())),
    Stream.catch((error) =>
      error instanceof ClientOutdated || error instanceof Unauthenticated
        ? Stream.fromEffect(
          error instanceof ClientOutdated
            ? setConnection("outdated")
            : Effect.andThen(setConnection("signedOut"), Reactivity.invalidate([sessionReactivityKey]))
        ).pipe(
          Stream.drain,
          Stream.concat(Stream.never)
        )
        : Stream.fromEffect(setConnection("reconnecting")).pipe(Stream.drain, Stream.concat(Stream.fail(error)))
    ),
    Stream.retry(reconnectSchedule)
  )
})
