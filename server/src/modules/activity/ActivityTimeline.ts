import type { ActivityItem, ActivityKind } from "@envoyos/tide-domain/activity/Activity"
import type { UserId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import type { PostCard } from "@envoyos/tide-domain/library/PostCard"
import type { ActionKind, ClickKind } from "@envoyos/tide-domain/x/XAction"
import { and, eq, gte, type SQL, sql } from "drizzle-orm"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import { Database } from "../../platform/db/Database.ts"
import { before, type Cursor, pageOf } from "../../platform/db/Keyset.ts"
import { PostCards } from "../posts/PostCards.ts"
import { type ActivityQuery, activityReads, millis } from "./ActivityReads.ts"
import { actions, clicks, searches, videoWatches, views } from "./tables.ts"

/**
 * Every kind of activity in one timeline, newest first; `ActivityLog`'s `timeline`.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const activityTimeline = Effect.gen(function*() {
  const db = yield* Database
  const cards = yield* PostCards
  const { cardsOf, start } = yield* activityReads

  return Effect.fn("ActivityLog.timeline")(function*(
    userId: UserId,
    query: ActivityQuery & { readonly kinds?: ReadonlyArray<ActivityKind> | undefined }
  ) {
    const { account, cursor, owner, size } = yield* start(userId, query)
    const wanted = new Set(query.kinds ?? ["action", "read", "click", "search", "video"])
    // Each kind's newest rows before the cursor in one shape, read in its index's order and cut at the page: the
    // page is the newest of what every kind returns. The union names the columns (any kind may come first).
    const newest = (
      table: typeof actions | typeof views | typeof clicks | typeof searches | typeof videoWatches,
      key: SQL,
      columns: SQL
    ) =>
      sql`(select ${columns} from ${table} where ${
        and(
          eq(table.userId, owner),
          eq(table.accountId, account),
          query.since === undefined ? undefined : gte(table.at, query.since),
          before(table.at, key, cursor)
        )
      } order by ${table.at} desc, ${key} desc limit ${size + 1})`
    const parts: Array<SQL> = []
    if (wanted.has("action")) {
      const key = sql`${actions.captureId}::text || ':' || ${actions.record}`
      parts.push(newest(
        actions,
        key,
        sql`'action' as kind, ${actions.at} as at, ${key} as key, ${actions.kind} as detail,
        ${actions.xPostId} as post_id, ${actions.xUserId} as person_id, ${actions.text} as text, null::int as dwell,
        null::text as href, null::text as label, null::int as plays, null::real as furthest, null::real as duration,
        null::boolean as ended`
      ))
    }
    if (wanted.has("read")) {
      const key = sql`${views.captureId}::text || ':' || ${views.record} || ':' || ${views.xPostId}`
      parts.push(newest(
        views,
        key,
        sql`'read', ${views.at}, ${key}, null, ${views.xPostId}, null, null, ${views.dwellMs}, null, null, null, null,
        null, null`
      ))
    }
    if (wanted.has("click")) {
      const key = sql`${clicks.captureId}::text || ':' || ${clicks.record}`
      parts.push(newest(
        clicks,
        key,
        sql`'click', ${clicks.at}, ${key}, ${clicks.kind}, ${clicks.xPostId}, null, null, null, ${clicks.href},
        ${clicks.label}, null, null, null, null`
      ))
    }
    if (wanted.has("search")) {
      const key = sql`${searches.captureId}::text || ':' || ${searches.record}`
      parts.push(newest(
        searches,
        key,
        sql`'search', ${searches.at}, ${key}, ${searches.product}, null, null, ${searches.query}, null, null, null,
        null, null, null, null`
      ))
    }
    if (wanted.has("video")) {
      const key = sql`${videoWatches.captureId}::text || ':' || ${videoWatches.xPostId}`
      parts.push(newest(
        videoWatches,
        key,
        sql`'video', ${videoWatches.at}, ${key}, null, ${videoWatches.xPostId}, null, null, null, null, null,
        ${videoWatches.plays}, ${videoWatches.furthestS}, ${videoWatches.durationS}, ${videoWatches.ended}`
      ))
    }
    if (parts.length === 0) return { items: [], nextPageToken: null }

    const { rows } = yield* db.execute<{
      kind: ActivityKind
      at: Date | string
      key: string
      detail: string | null
      post_id: XPostId | null
      person_id: XUserId | null
      text: string | null
      dwell: number | null
      href: string | null
      label: string | null
      plays: number | null
      furthest: number | null
      duration: number | null
      ended: boolean | null
    }>(
      sql`select * from (${sql.join(parts, sql` union all `)}) as items(kind, at, key, detail, post_id, person_id,
        text, dwell, href, label, plays, furthest, duration, ended)
      order by at desc, key desc limit ${size + 1}`
    ).pipe(Effect.orDie)

    const posts = yield* cardsOf(userId, rows.map((row) => row.post_id))
    const people = yield* cards.people(userId, rows.flatMap((row) => row.person_id === null ? [] : [row.person_id]))
    const card = (id: XPostId | null): PostCard | null => id === null ? null : posts.get(id) ?? null

    return pageOf(
      rows,
      size,
      (row): Cursor => ({ at: millis(row.at), key: row.key }),
      (page) =>
        page.map((row): ActivityItem => {
          const at = DateTime.makeUnsafe(row.at)
          switch (row.kind) {
            case "action":
              return {
                kind: "action",
                at,
                action: row.detail as ActionKind,
                post: card(row.post_id),
                person: row.person_id === null ? null : people.get(row.person_id) ?? null,
                text: row.text
              }
            case "read":
              return { kind: "read", at, dwellMs: row.dwell ?? 0, post: card(row.post_id) }
            case "click":
              return {
                kind: "click",
                at,
                click: row.detail as ClickKind,
                post: card(row.post_id),
                href: row.href,
                label: row.label
              }
            case "search":
              return { kind: "search", at, query: row.text ?? "", product: row.detail }
            case "video":
              return {
                kind: "video",
                at,
                post: card(row.post_id),
                plays: row.plays ?? 0,
                furthestS: row.furthest ?? 0,
                durationS: row.duration,
                ended: row.ended ?? false
              }
          }
        })
    )
  })
})
