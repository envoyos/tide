import { AccountId, CaptureId, RebuildId, SuggestionId, UserId, XPostId } from "@envoyos/tide-domain/Ids"
import { and, eq, isNotNull, isNull } from "drizzle-orm"
import { Effect, Schema } from "effect"
import { fromUUID } from "typeid-js"
import { accounts } from "../modules/accounts/tables.ts"
import { DriftTriage } from "../modules/alerts/DriftTriage.ts"
import { CaptureParsing } from "../modules/capture/CaptureParsing.ts"
import { armResume } from "../modules/capture/CaptureResume.ts"
import { Captures } from "../modules/capture/Captures.ts"
import { rebuildBatch } from "../modules/capture/RebuildCaptures.ts"
import { Rebuilds } from "../modules/capture/Rebuilds.ts"
import { StoredMedia } from "../modules/media/StoredMedia.ts"
import { posts } from "../modules/posts/tables.ts"
import { MatchJudge } from "../modules/publishing/MatchJudge.ts"
import { wakeReminder } from "../modules/reminders/DeliverReminder.ts"
import { MatchAsk } from "../modules/telegram/Matches.ts"
import { ReplyWindows } from "../modules/windows/ReplyWindows.ts"
import { Database } from "../platform/db/Database.ts"
import { references } from "./Intents.ts"

const read = <S extends Schema.Decoder<unknown>>(schema: S, input: unknown) =>
  Schema.decodeUnknownEffect(schema, { onExcessProperty: "error" })(input)

/**
 * Resolve references under the authenticated assignment owner. The runtime supplies the current lease.
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const work = Effect.fn("Tide.work")(function*(owner: string, job: string, input: unknown) {
  const user = UserId.make(fromUUID(owner, "user"))
  switch (job) {
    case "capture.parse": {
      const { capture } = yield* read(references[job], input)
      yield* (yield* CaptureParsing).parse(user, CaptureId.make(fromUUID(capture, "capture")))
      break
    }
    case "capture.rebuild": {
      const { rebuild, start } = yield* read(references[job], input)
      yield* rebuildBatch(user, rebuild, start)
      break
    }
    case "capture.restore": {
      const { rebuild } = yield* read(references[job], input)
      yield* (yield* Rebuilds).runRestore(user, RebuildId.make(fromUUID(rebuild, "rebuild")))
      break
    }
    case "capture.arm": {
      const { hour } = yield* read(references[job], input)
      yield* armResume(hour)
      break
    }
    case "capture.resume": {
      yield* read(references[job], input)
      yield* (yield* Captures).resume(user)
      break
    }
    case "media.copy": {
      const { post } = yield* read(references[job], input)
      const xPostId = yield* read(XPostId, post)
      const [found] = yield* (yield* Database).select({ post: posts.post }).from(posts).innerJoin(
        accounts,
        and(
          eq(accounts.userId, posts.userId),
          eq(accounts.xUserId, posts.authorXUserId),
          isNull(accounts.archivedAt),
          isNotNull(accounts.verifiedAt)
        )
      ).where(and(eq(posts.userId, user), eq(posts.xPostId, xPostId), isNull(posts.deletedAt))).limit(
        1
      )
      if (found) yield* (yield* StoredMedia).copyPost(user, found.post)
      break
    }
    case "match.judge": {
      const { post, suggestions } = yield* read(references[job], input)
      const ids = suggestions.map((id) => SuggestionId.make(fromUUID(id, "suggestion")))
      const left = yield* (yield* MatchJudge).judge(user, yield* read(XPostId, post), ids)
      for (const id of left) yield* (yield* MatchAsk).send(user, id)
      break
    }
    case "drift.triage": {
      const { key, operation } = yield* read(references[job], input)
      yield* (yield* DriftTriage).triage(user, key, operation)
      break
    }
    case "window.open": {
      const { account, post } = yield* read(references[job], input)
      yield* (yield* ReplyWindows).open(user, AccountId.make(fromUUID(account, "account")), yield* read(XPostId, post))
      break
    }
    case "reminder.arm":
    case "reminder.deliver": {
      const { reminder, wait } = yield* read(references[job], input)
      yield* wakeReminder(user, reminder, wait, job === "reminder.arm")
      break
    }
    default:
      return false
  }
  return true
})
