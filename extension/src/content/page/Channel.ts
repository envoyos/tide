// The hook (in X's page) and the relay (in the extension's isolated world) talk over a private MessagePort. The relay
// posts the port once, at document_start, before any of X's scripts run; the hook takes the first port it is offered
// and stops the message there, so the page never sees the port and can't send records through it.
//
// Reloading or updating the extension leaves both running in every open page of X: the hook still works, and the relay
// is cut off. The background then runs a new relay in the page, which tells the old one with `TAKEOVER`. The old one
// posts `LEFT` and closes its port, and the hook moves to the one it was offered last. The hook answers each port it
// takes with `TAKEN`, so a relay no hook answers knows that only reloading the page helps.

/** The key of the one message that carries the port. */
export const CHANNEL_KEY = "tide:channel"

/** What the hook posts on a port once its records go there. */
export const TAKEN = "tide:taken"

/** What a relay posts before it closes its port. Chromium has no event for a port that closed. */
export const LEFT = "tide:left"

/** The event on the document by which a newly loaded extension's scripts tell the ones before them that they run. */
export const TAKEOVER = "tide:takeover"

/** Whether `event` offers the channel: a message from this window carrying a port. */
export const isChannelOffer = (event: MessageEvent, page: Window): boolean =>
  event.source === page && typeof event.data === "object" && event.data !== null &&
  (event.data as Record<string, unknown>)[CHANNEL_KEY] === true && event.ports[0] !== undefined
