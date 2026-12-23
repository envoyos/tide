import type { InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import type { AccountId, UserId } from "@envoyos/tide-domain/Ids"
import { Mention, Notification } from "@envoyos/tide-domain/mentions/Mention"
import { and, type AnyColumn, desc, eq, exists, gte, ne, or, type SQL, sql } from "drizzle-orm"
import { alias, union } from "drizzle-orm/pg-core"
import * as Context from "effect/Context"
import type * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { Database } from "../../platform/db/Database.ts"
import { before, cursorOf, DEFAULT_PAGE_SIZE, type Page, pageOf } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { actions } from "../activity/tables.ts"
import { xNotifications } from "../engagement/tables.ts"
import { PostCards } from "../posts/PostCards.ts"
import { posts } from "../posts/tables.ts"

/**
 * A read of one account's mentions or notifications, from `since`, a page at a time.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface MentionsQuery {
  readonly account: AccountId
  readonly since?: DateTime.Utc | undefined
  readonly pageSize?: number | undefined
  readonly pageToken?: string | undefined
}

const answers = alias(posts, "answers")

/**
 * What waits for one of the user's accounts: posts replying to it, mentioning it or quoting its posts (from every post
 * the user's captures hold), each answered once the account replied to it (seen as its post, or as its own reply
 * request); and X's notifications with the people and posts they name.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Mentions extends Context.Service<Mentions, {
  readonly mentions: (
    userId: UserId,
    query: MentionsQuery & { readonly unanswered?: boolean | undefined }
  ) => Effect.Effect<Page<Mention>, NotFound | InvalidRequest>
  readonly notifications: (
    userId: UserId,
    query: MentionsQuery
  ) => Effect.Effect<Page<Notification>, NotFound | InvalidRequest>
}>()("@envoyos/tide-server/Mentions") {
  static readonly layer = Layer.effect(
    Mentions,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const cards = yield* PostCards

      const mentions = Effect.fn("Mentions.mentions")(function*(
        userId: UserId,
        query: MentionsQuery & { readonly unanswered?: boolean | undefined }
      ) {
        const account = yield* accounts.get(userId, query.account)
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE
        if (account.xUserId === null) return { items: [], nextPageToken: null }
        const me = account.xUserId

        const replied = sql`${posts.post}->'replyTo'->>'userId' = ${me}`
        const mentioned = sql`${posts.post}->'entities'->'mentions' @> ${JSON.stringify([{ xUserId: me }])}::jsonb`
        const quotedPost = db.select({ xPostId: answers.xPostId }).from(answers).where(and(
          eq(answers.userId, userId),
          eq(answers.xPostId, sql`${posts.post}->>'quoteOf'`),
          eq(answers.authorXUserId, me)
        ))
        const quoted = exists(quotedPost)
        const answeredOf = (postId: AnyColumn) =>
          or(
            exists(
              db.select().from(answers).where(and(
                eq(answers.userId, userId),
                eq(answers.authorXUserId, me),
                sql`${answers.post}->'replyTo'->>'postId' = ${postId}`
              ))
            ),
            exists(
              db.select().from(actions).where(and(
                eq(actions.userId, userId),
                eq(actions.accountId, account.id),
                eq(actions.kind, "reply"),
                eq(actions.xPostId, postId)
              ))
            )
          )!

        // Replies, mentions and quotes each have their own index: one page of each, merged, instead of one filter
        // that no index serves.
        const page = (match: SQL, quotes = false) => {
          const from = db.select({ xPostId: posts.xPostId, at: posts.createdAt }).from(posts).$dynamic()
          const newest = (quotes
            // Quotes probe the quoted post, one quote at a time: as a semi-join, PostgreSQL reads and sorts every
            // post the account wrote instead.
            ? from.innerJoinLateral(quotedPost.limit(1).as("quoted"), sql`true`)
            : from).where(and(
              eq(posts.userId, userId),
              match,
              ne(posts.authorXUserId, me),
              // A repost ("RT @me: …") names the account but says nothing to it.
              sql`${posts.post}->>'repostOf' is null`,
              query.since === undefined ? undefined : gte(posts.createdAt, query.since),
              before(posts.createdAt, posts.xPostId, cursor)
            )).orderBy(desc(posts.createdAt), desc(posts.xPostId))
            // Whether a post was answered is asked of the newest first, until the page is full. The offset keeps
            // PostgreSQL from asking it of every match before sorting them: mentions and quotes have no index by time.
            .offset(0).as("newest")
          return db.select({ xPostId: newest.xPostId, at: newest.at }).from(newest).where(
            query.unanswered === true ? sql`not ${answeredOf(newest.xPostId)}` : undefined
          ).orderBy(desc(newest.at), desc(newest.xPostId)).limit(size + 1)
        }
        const candidates = union(page(replied), page(mentioned), page(sql`${posts.post}->>'quoteOf' is not null`, true))
          .orderBy(
            sql`created_at desc`,
            sql`x_post_id desc`
          ).limit(size + 1).as("candidates")

        const rows = yield* db.select({
          xPostId: posts.xPostId,
          at: posts.createdAt,
          replied: sql<boolean>`${replied}`,
          quoted: sql<boolean>`${quoted}`,
          answered: sql<boolean>`${answeredOf(posts.xPostId)}`
        }).from(candidates).innerJoin(
          posts,
          and(eq(posts.userId, userId), eq(posts.xPostId, candidates.xPostId))
        ).orderBy(desc(posts.createdAt), desc(posts.xPostId)).pipe(Effect.orDie)
        const found = yield* cards.cards(userId, rows.map((row) => row.xPostId))

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.at.epochMilliseconds, key: row.xPostId }),
          (page) =>
            page.flatMap((row) => {
              const card = found.get(row.xPostId)
              return card === undefined ? [] : [
                new Mention({
                  card,
                  kind: row.replied ? "replied" : row.quoted ? "quoted" : "mentioned",
                  at: row.at,
                  answered: row.answered
                })
              ]
            })
        )
      })

      const notifications = Effect.fn("Mentions.notifications")(function*(userId: UserId, query: MentionsQuery) {
        yield* accounts.get(userId, query.account)
        const cursor = yield* cursorOf(query.pageToken)
        const size = query.pageSize ?? DEFAULT_PAGE_SIZE
        const rows = yield* db.select().from(xNotifications).where(and(
          eq(xNotifications.userId, userId),
          eq(xNotifications.accountId, query.account),
          query.since === undefined ? undefined : gte(xNotifications.at, query.since),
          before(xNotifications.at, xNotifications.xNotificationId, cursor)
        )).orderBy(desc(xNotifications.at), desc(xNotifications.xNotificationId)).limit(size + 1).pipe(Effect.orDie)
        const page = rows.slice(0, size)
        const actors = yield* cards.people(userId, page.flatMap((row) => row.actorIds))
        const found = yield* cards.cards(userId, page.flatMap((row) => row.postIds))

        return pageOf(
          rows,
          size,
          (row) => ({ at: row.at.epochMilliseconds, key: row.xNotificationId }),
          (page) =>
            page.map((row) =>
              new Notification({
                id: row.xNotificationId,
                kind: row.kind,
                message: row.message,
                url: row.url,
                at: row.at,
                actors: row.actorIds.flatMap((id) => actors.get(id) ?? []),
                posts: row.postIds.flatMap((id) => found.get(id) ?? [])
              })
            )
        )
      })

      return Mentions.of({ mentions, notifications })
    })
  )
}
