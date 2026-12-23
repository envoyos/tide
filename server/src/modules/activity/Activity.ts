import type { UserId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { and, eq, sql } from "drizzle-orm"
import { chunksOf } from "effect/Array"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Predicate from "effect/Predicate"
import type { Executor } from "../../platform/db/Database.ts"
import { posts } from "../posts/tables.ts"
import type { OwnedRow } from "../users/tables.ts"
import { actions, browsingSessions, clicks, searches, videoWatches, views } from "./tables.ts"

type Row<T extends { $inferInsert: object }> = OwnedRow<T>

/**
 * What one capture recorded of the user's browsing and actions, for its accounts.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ActivityRows {
  readonly actions: ReadonlyArray<Row<typeof actions>>
  readonly clicks: ReadonlyArray<Row<typeof clicks>>
  readonly views: ReadonlyArray<Row<typeof views>>
  readonly watches: ReadonlyArray<Row<typeof videoWatches>>
  readonly searches: ReadonlyArray<Row<typeof searches>>
  readonly sessions: ReadonlyArray<Row<typeof browsingSessions>>
}

// Postgres takes at most 65,535 parameters a statement: rows go in chunks well under that.
const CHUNK = 500

/**
 * The user's activity on X, written from parsed captures: actions, clicks, views, videos watched, searches and
 * sessions. Rows are keyed by their capture and record, so parsing a capture again writes nothing twice. Actions and
 * views carry their post's author when tide has the post (`Posts.save` fills it in when the post comes later).
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Activity extends Context.Service<Activity, {
  readonly save: (executor: Executor, userId: UserId, rows: ActivityRows) => Effect.Effect<void>
}>()("@envoyos/tide-server/Activity") {
  static readonly layer = Layer.succeed(
    Activity,
    Activity.of({
      save: Effect.fn("Activity.save")(function*(executor: Executor, userId: UserId, rows: ActivityRows) {
        const own = <T extends object>(list: ReadonlyArray<T>) =>
          chunksOf(list.map((row) => ({ ...row, userId })), CHUNK)
        // The authors of the chunk's posts that its rows don't name (posts from earlier captures): one read a chunk.
        const authored = Effect.fnUntraced(function*<
          T extends {
            readonly xPostId?: XPostId | null | undefined
            readonly authorXUserId?: XUserId | null | undefined
          }
        >(chunk: Array<T>) {
          const unnamed = (row: T) => Predicate.isNotNullish(row.xPostId) && Predicate.isNullish(row.authorXUserId)
          const ids = [...new Set(chunk.flatMap((row) => unnamed(row) ? [row.xPostId!] : []))]
          if (ids.length === 0) return chunk
          const found = yield* executor.select({ xPostId: posts.xPostId, author: posts.authorXUserId }).from(posts)
            .where(and(eq(posts.userId, userId), sql`${posts.xPostId} = any(${sql.param(ids)}::text[])`))
          const authorOf = new Map(found.map((row) => [row.xPostId, row.author]))
          return chunk.map((row) => unnamed(row) ? { ...row, authorXUserId: authorOf.get(row.xPostId!) ?? null } : row)
        })
        for (const chunk of own(rows.actions)) {
          yield* executor.insert(actions).values(yield* authored(chunk)).onConflictDoNothing()
        }
        for (const chunk of own(rows.clicks)) yield* executor.insert(clicks).values(chunk).onConflictDoNothing()
        for (const chunk of own(rows.views)) {
          yield* executor.insert(views).values(yield* authored(chunk)).onConflictDoNothing()
        }
        for (const chunk of own(rows.watches)) yield* executor.insert(videoWatches).values(chunk).onConflictDoNothing()
        for (const chunk of own(rows.searches)) yield* executor.insert(searches).values(chunk).onConflictDoNothing()
        for (const chunk of own(rows.sessions)) {
          yield* executor.insert(browsingSessions).values(chunk).onConflictDoNothing()
        }
      }, Effect.orDie)
    })
  )
}
