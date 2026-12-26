/**
 * While the app is open, its grant is checked again whenever the tab comes back (`revalidation.ts`), so a changed owner
 * never sees the last owner's screen.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"

import type { readIdentity } from "./identity.ts"
import { revalidate } from "./revalidation.ts"
import type { Session } from "./session.ts"

type Identity = Effect.Success<ReturnType<typeof readIdentity>>
type Signed = Exclude<Identity, string>

/**
 * Why the server ended the session: the app gives way to the screen that says so.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type GrantEnd = Exclude<Identity, Signed | "unavailable">

/**
 * Checks who `signed` in again with `read` on each return to the tab, and closes `session` when that changed: `end`
 * then replaces the app when the server ended it, and `reload` loads it afresh for whoever is signed in now.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export const watchGrant = (
  read: Effect.Effect<Identity, unknown>,
  signed: Signed,
  session: Pick<Session, "close">,
  { end, reload }: { readonly end: (reason: GrantEnd) => void; readonly reload: () => void }
) =>
  revalidate(Effect.gen(function*() {
    const next = yield* read.pipe(Effect.catch(() => Effect.succeed("unavailable" as const)))

    // A visible app has nothing to hide. A hidden one waits, blank, for an answer.
    if (next === "unavailable") return document.body.hidden ? "unanswered" : "current"

    if (typeof next === "string") {
      // The same owner can come back by signing in or reloading. A guest is someone else.
      session.close({ sameOwner: next !== "guest" })
      end(next)
      document.body.hidden = document.hidden
      return "over"
    }

    if (next.actor.id !== signed.actor.id || next.installation !== signed.installation) {
      session.close({ sameOwner: false })
      reload()
      return "over"
    }

    if (next.revision !== signed.revision || next.csrf !== signed.csrf) {
      // The same owner, with a new release or session of their own.
      session.close({ sameOwner: true })
      reload()
      return "over"
    }

    return "current"
  }))
