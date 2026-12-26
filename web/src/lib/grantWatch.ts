/**
 * While the app is open, its grant is checked again whenever the tab comes back (`revalidation.ts`), so a changed owner
 * never sees the last owner's screen.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"

import { keepHeldDones, scopeDones } from "./heldDones.ts"
import type { readIdentity } from "./identity.ts"
import { revalidate } from "./revalidation.ts"

type Identity = Effect.Success<ReturnType<typeof readIdentity>>
type Session = Exclude<Identity, string>

/**
 * Why the server ended the session: the app gives way to the screen that says so.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type GrantEnd = Exclude<Identity, Session | "unavailable">

/**
 * Checks `session` again with `read` on each return to the tab, until it ends. `end` replaces the app when the server
 * ends the session; `reload` loads it afresh when the same owner's session changed.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export const watchGrant = (
  read: Effect.Effect<Identity, unknown>,
  session: Session,
  { end, reload }: { readonly end: (reason: GrantEnd) => void; readonly reload: () => void }
) =>
  revalidate(Effect.gen(function*() {
    const next = yield* read.pipe(Effect.catch(() => Effect.succeed("unavailable" as const)))

    // A visible app has nothing to hide. A hidden one waits, blank, for an answer.
    if (next === "unavailable") return document.body.hidden ? "unanswered" : "current"

    if (typeof next === "string") {
      // The same owner can come back by signing in or reloading, and send the Dones still held. A guest can't.
      if (next === "guest") scopeDones()
      else keepHeldDones(Date.now())
      end(next)
      document.body.hidden = document.hidden
      return "over"
    }

    if (next.actor.id !== session.actor.id || next.installation !== session.installation) {
      scopeDones()
      reload()
      return "over"
    }

    if (next.revision !== session.revision || next.csrf !== session.csrf) {
      // The same owner, with a new release or session: the page that loads next sends them with its own token.
      keepHeldDones(Date.now())
      reload()
      return "over"
    }

    return "current"
  }))
