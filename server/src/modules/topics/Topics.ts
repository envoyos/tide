import type { UserId, XPostId } from "@envoyos/tide-domain/Ids"
import { and, eq, inArray, type SQL, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { posts } from "../posts/tables.ts"

/**
 * Which of an account's pillars a post is about, for now by Postgres full text: a pillar matches a post whose text
 * holds all of the pillar's words, stemmed ("Building in public" matches "built this in public"). Matched when asked,
 * so a pillar changed applies at once. Embeddings can replace this behind the same service.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Topics extends Context.Service<Topics, {
  /** The pillars each of `ids` is about, by post id; posts about none are left out. */
  readonly of: (
    userId: UserId,
    pillars: ReadonlyArray<string>,
    ids: ReadonlyArray<XPostId>
  ) => Effect.Effect<ReadonlyMap<XPostId, ReadonlyArray<string>>>
  /** A column on `posts`: the pillars of `pillars` the post is about, in their order (empty with none). */
  readonly about: (pillars: ReadonlyArray<string>) => SQL<Array<string>>
  /** A condition on `posts`: about any of `pillars` (never true with none). */
  readonly onAny: (pillars: ReadonlyArray<string>) => SQL
}>()("@envoyos/tide-server/Topics") {
  static readonly layer = Layer.effect(
    Topics,
    Effect.gen(function*() {
      const db = yield* Database

      const onAny = (pillars: ReadonlyArray<string>) =>
        pillars.length === 0
          ? sql`false`
          : sql`${posts.search} @@ (${
            sql.join(pillars.map((pillar) => sql`plainto_tsquery('english', ${pillar})`), sql` || `)
          })`

      // A test per pillar, not a subquery over them: the subquery ran for every post and parsed each pillar again.
      const about = (pillars: ReadonlyArray<string>) =>
        pillars.length === 0
          ? sql<Array<string>>`'{}'::text[]`
          : sql<Array<string>>`array_remove(array[${
            sql.join(
              pillars.map((pillar) =>
                sql`case when ${posts.search} @@ plainto_tsquery('english', ${pillar}) then ${pillar}::text end`
              ),
              sql`, `
            )
          }], null)`

      const of = Effect.fn("Topics.of")(function*(
        userId: UserId,
        pillars: ReadonlyArray<string>,
        ids: ReadonlyArray<XPostId>
      ) {
        if (pillars.length === 0 || ids.length === 0) return new Map<XPostId, ReadonlyArray<string>>()
        const rows = yield* db.select({
          id: posts.xPostId,
          topics: about(pillars)
        }).from(posts).where(
          and(eq(posts.userId, userId), inArray(posts.xPostId, [...new Set(ids)]))
        ).pipe(Effect.orDie)
        return new Map(rows.filter((row) => row.topics.length > 0).map((row) => [row.id, row.topics]))
      })

      return Topics.of({ of, about, onAny })
    })
  )
}
