/**
 * Dones held through their Undo time. The server can't take a Done back, so it hears of one only when Undo is gone.
 * Until then the Done lives here, module-wide, so leaving a screen still sends it. Leaving the page sends what is held
 * at once. Signing in again keeps it for the next session to send, since a lapsed session can't send it.
 * @stability unstable
 * @since 0.0.1
 */
import { AccountId, XUserId } from "@envoyos/tide-domain/Ids"
import { Option, Schema } from "effect"

/**
 * What a held Done tells the server, and whom it names when it fails.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface HeldDone {
  readonly accountId: AccountId
  readonly xUserId: XUserId
  readonly handle: string
}

const KeptDones = Schema.fromJsonString(Schema.Struct({
  scope: Schema.String,
  entries: Schema.Array(Schema.Struct({
    accountId: AccountId,
    xUserId: XUserId,
    handle: Schema.String,
    key: Schema.String,
    at: Schema.Number
  }))
}))

const held = new Map<string, {
  readonly done: HeldDone
  readonly timer: ReturnType<typeof setTimeout>
  readonly send: () => void
}>()

const storageKey = "tide.heldDones"

// Session storage can be missing or full (private windows, quotas). Kept Dones are a convenience, so a storage that
// refuses means none are kept, never a failed sign-out.
const forgetKept = () => {
  try {
    sessionStorage.removeItem(storageKey)
  } catch {
    // Nothing was kept to forget.
  }
}

let scope: string | undefined

/**
 * Scopes held Dones to one owner and installation. A new scope cancels the unsent ones, and no scope also forgets the
 * kept ones.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export function scopeDones(next?: string) {
  if (scope !== next) {
    for (const key of held.keys()) releaseDone(key)
  }

  scope = next
  if (!next) forgetKept()
}

// A Done kept across signing in is sent only this soon after: later, the person may have written again.
const KEPT_MS = 15 * 60_000

const sendHeld = (key: string) => {
  const entry = held.get(key)
  if (entry === undefined) return

  clearTimeout(entry.timer)
  held.delete(key)
  entry.send()
}

const sendAllHeld = () => {
  for (const key of held.keys()) sendHeld(key)
}

let listening = false

/**
 * Holds `done` under `key` for `ms`, then calls `send`. Leaving the page calls `send` at once, so the request must
 * survive the page (a `keepalive` fetch).
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const holdDone = (key: string, done: HeldDone, ms: number, send: () => void): void => {
  if (!listening && typeof window !== "undefined") {
    listening = true
    window.addEventListener("pagehide", sendAllHeld)
  }

  clearTimeout(held.get(key)?.timer)
  held.set(key, { done, send, timer: setTimeout(() => sendHeld(key), ms) })
}

/**
 * Drops the Done held under `key`: false when it was already sent, so Undo is too late.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const releaseDone = (key: string): boolean => {
  const entry = held.get(key)
  if (entry === undefined) return false

  clearTimeout(entry.timer)
  held.delete(key)

  return true
}

/**
 * Keeps every held Done for the next session in this tab, instead of sending it: for signing in again.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const keepHeldDones = (now: number): void => {
  const kept = [...held].map(([key, { done }]) => ({ ...done, key, at: now }))
  for (const key of held.keys()) releaseDone(key)

  if (!scope || kept.length === 0) return

  const value = Schema.encodeSync(KeptDones)({ scope, entries: kept })
  try {
    sessionStorage.setItem(storageKey, value)
  } catch {
    // The Dones are dropped, as a page that goes away without storage drops them.
  }
}

const readKept = (): Option.Option<string> => {
  try {
    const value = sessionStorage.getItem(storageKey)
    sessionStorage.removeItem(storageKey)
    return Option.fromNullOr(value)
  } catch {
    return Option.none()
  }
}

/**
 * Takes the Dones a previous session in this tab kept, recent enough to send, by key; each is returned once.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const takeKeptDones = (now: number): ReadonlyArray<{ readonly key: string; readonly done: HeldDone }> => {
  const kept = Option.flatMap(readKept(), (value) => Schema.decodeUnknownOption(KeptDones)(value))

  return Option.match(kept, {
    onNone: () => [],
    onSome: (dones) =>
      dones.scope !== scope
        ? []
        : dones.entries.flatMap(({ at, key, ...done }) => now - at <= KEPT_MS ? [{ key, done }] : [])
  })
}
