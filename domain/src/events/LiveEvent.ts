/**
 * Live events, streamed to the signed-in web app over Server-Sent Events (`GET /tide/events`). They are a wake-up,
 * not the record: the web app reads what changed again, and reads everything again after a reconnect, so a missed
 * event never leaves stale data.
 *
 * @since 0.0.1
 */
import * as Duration from "effect/Duration"
import * as Schema from "effect/Schema"

/**
 * How often the server sends a `Heartbeat`. A client that hears nothing for a few intervals treats the stream as
 * dropped: proxies can keep a dead connection open without ever closing it.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const heartbeatInterval = Duration.seconds(25)

/**
 * What changed for the owner, named as Core live hints name it. Each is also a topic in the release's `events`.
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const LiveChange = Schema.Literals([
  /** A device was paired. */
  "device.paired",
  /** A suggestion was made for one of the owner's accounts, by the owner or an agent. */
  "suggestion.created",
  /** A suggestion changed: edited, kept, scheduled, skipped, restored, expired. */
  "suggestion.changed",
  /** A post was matched to the suggestion it came from. */
  "suggestion.posted",
  /** A capture was parsed. */
  "capture.parsed",
  /** A reminder of a scheduled suggestion went out. */
  "reminder.sent",
  /** A memory entry was made or changed: by the owner, their agent, or expiry. */
  "memory.changed",
  /** Who waits for an account changed: a capture showed a reply either way, or the owner said done. */
  "waiting.changed",
  /**
   * Who is on an account's smart lists may have moved: a capture showed a standing change (a follow, an unfollow, a
   * new person) or the account interacting with someone. Their interactions come as `waiting.changed`.
   */
  "people.changed",
  /** A fresh post by someone in a circle opened a reply window, with its suggestion. */
  "window.opened"
])

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type LiveChange = typeof LiveChange.Type

/**
 * Every live event. Each is only ever sent to the owner it is about.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const LiveEvent = Schema.TaggedUnion({
  /** Sent every {@link heartbeatInterval}, so the client knows the stream is alive. */
  Heartbeat: { at: Schema.DateTimeUtc },
  /** Sent when the stream opens, and when a change may have been missed (one made in another process): read again. */
  Refresh: {},
  Changed: { change: LiveChange }
}).annotate({ identifier: "@envoyos/tide-domain/events/LiveEvent/LiveEvent" })

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type LiveEvent = typeof LiveEvent.Type
