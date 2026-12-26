/**
 * Dones held through their Undo time. The server can't take a Done back, so it hears of one only when Undo is gone.
 * Until then the session holds it, so leaving a screen still sends it, and leaving the page sends what is held at once.
 * Signing in again keeps it for the next session to send, since a lapsed session can't send it.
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

/**
 * One owner's held Dones.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface HeldDones {
  /**
   * Holds `done` under `key` for `ms`, then calls `send`. Leaving the page calls `send` at once, so the request must
   * survive the page (a `keepalive` fetch).
   */
  readonly hold: (key: string, done: HeldDone, ms: number, send: () => void) => void
  /** Drops the Done held under `key`: false when it was already sent, so Undo is too late. */
  readonly release: (key: string) => boolean
  /** Moves every held Done to this tab's storage for the owner's next session, unsent. */
  readonly keep: (now: number) => void
  /** Takes the Dones this owner's last session in the tab kept, recent enough to send; each is returned once. */
  readonly takeKept: (now: number) => ReadonlyArray<{ readonly key: string; readonly done: HeldDone }>
  /** Drops every held Done unsent, and stops listening for the page going away. */
  readonly discard: () => void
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

// A Done kept across signing in is sent only this soon after: later, the person may have written again.
const KEPT_MS = 15 * 60_000

const storageKey = "tide.heldDones"

// Session storage can be missing or full (private windows, quotas). Kept Dones are a convenience, so a storage that
// refuses means none are kept, never a failed sign-out.
const stored = <A>(use: (storage: Storage) => A): Option.Option<A> => {
  try {
    return Option.some(use(sessionStorage))
  } catch {
    return Option.none()
  }
}

/**
 * Forgets the Dones an earlier session kept: nobody who can send them is coming back.
 * @stability unstable
 * @category mutations
 * @since 0.1.0
 */
export const forgetKeptDones = (): void => {
  stored((storage) => storage.removeItem(storageKey))
}

/**
 * Holds Dones for the owner `scope` names. Without one, none are kept for a next session.
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const holdDones = (scope: string | null): HeldDones => {
  const held = new Map<string, {
    readonly done: HeldDone
    readonly timer: ReturnType<typeof setTimeout>
    readonly send: () => void
  }>()

  const release = (key: string): boolean => {
    clearTimeout(held.get(key)?.timer)
    return held.delete(key)
  }

  const send = (key: string) => {
    const entry = held.get(key)
    release(key)
    entry?.send()
  }

  const sendAll = () => {
    for (const key of held.keys()) send(key)
  }
  window.addEventListener("pagehide", sendAll)

  const releaseAll = () => {
    for (const key of held.keys()) release(key)
  }

  return {
    hold: (key, done, ms, tell) => {
      release(key)
      held.set(key, { done, send: tell, timer: setTimeout(() => send(key), ms) })
    },
    release,
    keep: (now) => {
      const entries = [...held].map(([key, { done }]) => ({ ...done, key, at: now }))
      releaseAll()
      if (scope === null || entries.length === 0) return

      const value = Schema.encodeSync(KeptDones)({ scope, entries })
      stored((storage) => storage.setItem(storageKey, value))
    },
    takeKept: (now) => {
      const value = stored((storage) => storage.getItem(storageKey))
      forgetKeptDones()

      const kept = Option.flatMap(value, Schema.decodeUnknownOption(KeptDones))
      if (Option.isNone(kept) || kept.value.scope !== scope) return []

      return kept.value.entries.flatMap(({ at, key, ...done }) => now - at <= KEPT_MS ? [{ key, done }] : [])
    },
    discard: () => {
      window.removeEventListener("pagehide", sendAll)
      releaseAll()
    }
  }
}
