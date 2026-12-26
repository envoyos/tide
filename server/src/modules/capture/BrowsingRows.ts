import type { BrowsingRecord } from "@envoyos/tide-domain/capture/Capture"
import type { AccountId, CaptureId } from "@envoyos/tide-domain/Ids"
import { type BrowsingMoment, clickOf, isNotInterested, sessionsOf, watchesOf } from "@envoyos/tide-x/Browsing"
import { groupBy } from "effect/Array"
import * as DateTime from "effect/DateTime"
import type { ActivityRows } from "../activity/Activity.ts"
import type { ReadCapture } from "./Readings.ts"

type UiRecord = Extract<BrowsingRecord, { readonly kind: "ui" }>

const at = (millis: number) => DateTime.makeUnsafe(millis)

type Rows = { -readonly [K in Exclude<keyof ActivityRows, "searches">]: Array<ActivityRows[K][number]> }

/**
 * What browsing records give: the posts on screen, clicks, videos watched and "Not interested", then the sessions they
 * and the responses make up. `responded` holds the moments of the capture's responses; `accountFor` names the account
 * signed in for a record's X account.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const browsingRows = (
  browsing: ReadCapture["browsing"],
  captureId: CaptureId,
  accountFor: (viewerId: string | null) => AccountId | undefined,
  responded: ReadonlyArray<BrowsingMoment>
): Rows => {
  const rows: Rows = { actions: [], clicks: [], views: [], watches: [], sessions: [] }
  const moments = [...responded]
  const ui: Array<{ readonly index: number; readonly record: UiRecord }> = []
  for (const { index, record } of browsing) {
    moments.push({
      viewerId: record.viewerId,
      at: record.capturedAt,
      ...(record.kind === "nav" ? { page: true } : {})
    })
    const accountId = accountFor(record.viewerId)
    if (accountId === undefined) continue
    if (record.kind === "seen") {
      for (const post of record.posts) {
        rows.views.push({
          accountId,
          captureId,
          record: index,
          xPostId: post.postId,
          dwellMs: post.dwellMs,
          pageUrl: post.pageUrl ?? null,
          at: at(post.at)
        })
        moments.push({ viewerId: record.viewerId, at: post.at, read: post.postId })
      }
    }
    if (record.kind === "ui") {
      ui.push({ index, record })
      if (isNotInterested(record) && record.post !== undefined) {
        rows.actions.push({
          accountId,
          captureId,
          record: index,
          kind: "notInterested",
          xPostId: record.post.id,
          xUserId: null,
          text: null,
          madePostId: null,
          at: at(record.at ?? record.capturedAt)
        })
        continue
      }
      const click = clickOf(record)
      if (click !== undefined) {
        rows.clicks.push({
          accountId,
          captureId,
          record: index,
          kind: click.kind,
          xPostId: click.postId,
          handle: click.handle,
          href: click.href,
          label: click.label,
          at: at(record.at ?? record.capturedAt)
        })
      }
    }
  }
  for (const [viewerId, records] of Object.entries(groupBy(ui, ({ record }) => record.viewerId ?? ""))) {
    const accountId = accountFor(viewerId === "" ? null : viewerId)
    if (accountId === undefined || records === undefined) continue
    const lastAt = Math.max(...records.map(({ record }) => record.capturedAt))
    for (const watch of watchesOf(records.map(({ record }) => record))) {
      rows.watches.push({
        accountId,
        captureId,
        xPostId: watch.postId,
        plays: watch.plays,
        furthestS: watch.furthestS,
        durationS: watch.durationS,
        ended: watch.ended,
        at: at(lastAt)
      })
    }
  }
  for (const session of sessionsOf(moments)) {
    const accountId = accountFor(session.viewerId)
    if (accountId === undefined) continue
    rows.sessions.push({
      accountId,
      captureId,
      startedAt: at(session.start),
      endedAt: at(session.end),
      pages: session.pages,
      read: session.read.length,
      engaged: session.engaged.length
    })
  }

  return rows
}
