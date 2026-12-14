// What of a record may be kept, by the pages it names (`@envoyos/tide-x/Pages`): nothing of one made on, or pointing
// to, a private page. The hook and the relay already never record there; this is checked again wherever records are
// kept or leave the browser, so records captured before that (an older build's, in the queue or the archive) never do.
import { isPrivatePage, isPrivateUrl } from "@envoyos/tide-x/Pages"
import type { CaptureRecord } from "../background/Queue.ts"
import type { PageRecord } from "./PageRecord.ts"

/**
 * `record` without what names a private page: `undefined` when the record itself does, and a `seen` record without the
 * posts seen on one (`undefined` when none is left).
 */
export const publicPartOf = <R extends PageRecord | CaptureRecord>(record: R): R | undefined => {
  switch (record.kind) {
    case "response":
      return record.pageUrl !== undefined && isPrivateUrl(record.pageUrl) ? undefined : record
    case "nav":
      return isPrivateUrl(record.url) ? undefined : record
    case "ui":
      return (record.pageUrl !== undefined && isPrivateUrl(record.pageUrl)) ||
          (record.target?.href !== undefined && isPrivateUrl(record.target.href))
        ? undefined
        : record
    case "unknown":
      return isPrivatePage(record.pagePath) ? undefined : record
    case "seen": {
      const posts = record.posts.filter((post) => post.pageUrl === undefined || !isPrivateUrl(post.pageUrl))
      if (posts.length === record.posts.length) return record
      return posts.length === 0 ? undefined : { ...record, posts }
    }
  }
}
