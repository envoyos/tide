import type { AccountId, UserId } from "@envoyos/tide-domain/Ids"
import { WINDOW_MAX_AGE } from "@envoyos/tide-domain/windows/Window"
import type { XPost } from "@envoyos/tide-domain/x/XPost"
import { and, eq, gt, inArray, isNull, lte } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as WorkflowEngine from "effect/workflow/WorkflowEngine"
import { Database } from "../../platform/db/Database.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { MemoryReads } from "../memory/MemoryReads.ts"
import { OpenReplyWindow } from "./OpenReplyWindow.ts"
import { replyWindows } from "./tables.ts"

/**
 * Claims the reply windows a parse's posts open: posts under `WINDOW_MAX_AGE`, not replies, not by one of the user's
 * accounts, whose author sits in a circle for an account. One row per account and post, claimed once ever, each
 * starting `OpenReplyWindow`. A later parse showing the post starts it again only while it has no decision.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class WindowClaims extends Context.Service<WindowClaims, {
  /** Claims and starts a window for each fresh circle post without a decision; returns how many it started. */
  readonly resume: (userId: UserId) => Effect.Effect<number>
  readonly consider: (userId: UserId, posts: ReadonlyArray<XPost>) => Effect.Effect<number>
}>()("@envoyos/tide-server/WindowClaims") {
  static readonly layer = Layer.effect(
    WindowClaims,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const memory = yield* MemoryReads
      const engine = yield* WorkflowEngine.WorkflowEngine

      // The server may have stopped between inserting a claim and starting its workflow. Reuse the original key.
      const resume = Effect.fn("WindowClaims.resume")(function*(userId: UserId) {
        const now = yield* DateTime.now
        const rows = yield* db.select({ accountId: replyWindows.accountId, postId: replyWindows.postId })
          .from(replyWindows).where(and(
            eq(replyWindows.userId, userId as `user_${string}`),
            isNull(replyWindows.decision),
            gt(replyWindows.seenAt, DateTime.subtractDuration(now, WINDOW_MAX_AGE)),
            lte(replyWindows.seenAt, DateTime.subtract(now, { minutes: 1 }))
          )).orderBy(replyWindows.seenAt).limit(100).pipe(Effect.orDie)
        for (const { accountId, postId } of rows) {
          yield* OpenReplyWindow.execute({ userId, accountId, postId }, { discard: true })
            .pipe(Effect.provideService(WorkflowEngine.WorkflowEngine, engine))
        }
        return rows.length
      })

      const consider = Effect.fn("WindowClaims.consider")(function*(userId: UserId, posts: ReadonlyArray<XPost>) {
        const now = yield* DateTime.now
        const mine = (yield* accounts.list(userId)).filter((account) => account.xUserId !== null)
        const own = new Set(mine.map((account) => account.xUserId as string))
        const fresh = posts.filter((post) =>
          !own.has(post.authorId) && post.replyTo === null && post.repostOf === null &&
          now.epochMilliseconds - post.createdAt.epochMilliseconds < Duration.toMillis(WINDOW_MAX_AGE)
        )
        if (fresh.length === 0) return 0

        let started = 0
        for (const account of mine) {
          const standings = yield* memory.standings(
            userId,
            [...new Set(fresh.map((post) => post.authorId))],
            account.id
          )
          const claimed = fresh.filter((post) => standings.get(post.authorId)?.circle != null)
          if (claimed.length === 0) continue
          const owner = userId as `user_${string}`
          const accountId = account.id as `account_${string}`
          yield* db.insert(replyWindows).values(claimed.map((post) => ({
            userId: owner,
            accountId,
            postId: post.id,
            authorId: post.authorId,
            seenAt: now
          }))).onConflictDoNothing().pipe(Effect.orDie)
          // The claim and the workflow start can't share a transaction, so a crash between them leaves a window with
          // no decision. Starting every undecided window again is safe: the workflow's idempotency key runs it once,
          // and `ReplyWindows.open` returns a recorded decision.
          const rows = yield* db.select({ postId: replyWindows.postId }).from(replyWindows).where(and(
            eq(replyWindows.userId, owner),
            eq(replyWindows.accountId, accountId),
            inArray(replyWindows.postId, claimed.map((post) => post.id)),
            isNull(replyWindows.decision)
          )).pipe(Effect.orDie)
          for (const { postId } of rows) {
            yield* OpenReplyWindow.execute({ userId, accountId: account.id as AccountId, postId }, { discard: true })
              .pipe(Effect.provideService(WorkflowEngine.WorkflowEngine, engine))
          }
          started += rows.length
        }
        return started
      })

      return WindowClaims.of({ consider, resume })
    })
  )
}
