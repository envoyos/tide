import type { UserId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import { Accounts } from "../accounts/Accounts.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { INTERACTING } from "../people/PeopleSignals.ts"
import { PeopleStats } from "../people/PeopleStats.ts"
import { Publishing } from "../publishing/Publishing.ts"
import { Posting } from "../suggestions/Posting.ts"
import { WindowClaims } from "../windows/WindowClaims.ts"
import type { captureWrites } from "./CaptureWrites.ts"
import type { ReadCapture } from "./Readings.ts"

type Written = Effect.Success<ReturnType<Effect.Success<typeof captureWrites>>>

/**
 * The steps after a capture's rows are committed, run each time it is parsed: its posts matched to suggestions, those
 * answering a deleted post withdrawn, who waits counted again, reply windows opened, and the owner's screens told.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const captureFollowUp = Effect.gen(function*() {
  const accounts = yield* Accounts
  const publishing = yield* Publishing
  const posting = yield* Posting
  const peopleStats = yield* PeopleStats
  const windows = yield* WindowClaims
  const live = yield* LiveEvents

  return Effect.fnUntraced(function*(
    userId: UserId,
    { deleted, read, related, rows }: Pick<Written, "deleted" | "related" | "rows"> & { readonly read: ReadCapture }
  ) {
    // The loop's last steps: the accounts' posts matched to the suggestions they came from, and their results kept.
    yield* publishing.posted(userId, rows.own)
    yield* publishing.analysed(userId, rows.analytics.posts)
    // A post deleted on X leaves nothing to answer: the open suggestions answering it are withdrawn.
    yield* posting.targetsDeleted(userId, deleted)
    // Who waits on the accounts: the people whose posts answered an account, and those the accounts answered.
    const accountOf = new Map(
      (yield* accounts.list(userId)).flatMap((account) =>
        account.xUserId === null ? [] : [[account.xUserId, account.id] as const]
      )
    )
    yield* peopleStats.afterParse(userId, [
      ...rows.engagement.interactions.flatMap(({ accountId, xUserId }) =>
        xUserId === null ? [] : [{ accountId, xUserId }]
      ),
      ...rows.own.flatMap((post) => {
        const accountId = accountOf.get(post.authorId)
        const person = post.replyTo?.userId ?? null
        return accountId === undefined || person === null ? [] : [{ accountId, xUserId: person }]
      })
    ]).pipe(Effect.catchCause((cause) => Effect.logWarning("People stats after a parse failed", { userId }, cause)))
    // Fresh posts by someone in a circle open reply windows, each judged once on `notify`.
    yield* windows.consider(userId, read.posts.map(({ post }) => post))
    yield* live.publish(userId, "capture.parsed")
    // Who is on the accounts' smart lists moves with a standing or an account's interaction; their interactions
    // arrive as `waiting.changed` above. Reads and follower counts move a few lists too, but in nearly every
    // capture: People shows those on the next change, a reconnect or a reopen.
    if (related || rows.activity.actions.some((action) => INTERACTING.includes(action.kind))) {
      yield* live.publish(userId, "people.changed")
    }
  })
})
