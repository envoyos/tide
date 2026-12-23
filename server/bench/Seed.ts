// A year of an active X user's data for one account, for the query benchmark. A few real captures go through the
// capture pipeline first (they verify the account and learn its X id); the year is then written in bulk with the same
// domain values the parser writes, so the rows have production's shapes without a year of parsing.
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { type UserId, type XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import { Accounts } from "../src/modules/accounts/Accounts.ts"
import { PeopleStats } from "../src/modules/people/PeopleStats.ts"
import { accountInput } from "../test/fixtures/Accounts.ts"
import { browsingRecords, responseRecord, VIEWER } from "../test/fixtures/Captures.ts"
import { ownerFixture } from "../test/fixtures/Users.ts"
import { ingest } from "../test/utils/TestCaptures.ts"
import { seedAgent } from "./seed/Agent.ts"
import { seedBrowsing } from "./seed/Browsing.ts"
import { DAY, generator, HOUR, type Owner, VOLUME } from "./seed/Generator.ts"
import { seedPeople } from "./seed/People.ts"
import { type DayPosts, posting } from "./seed/Posts.ts"
import { seedResults } from "./seed/Results.ts"

/** What the benchmark's calls read with: the owner, the account and ids that exist. */
export interface Seeded {
  readonly userId: UserId
  readonly account: Account
  /** One of the account's posts today, and a reply to it. */
  readonly ownPost: XPostId
  readonly replyToOwn: XPostId
  /** The last posts the feeds served, as an overlay sees them. */
  readonly recentPosts: ReadonlyArray<XPostId>
  readonly handles: ReadonlyArray<string>
  /** A term in about 0.1% of posts. */
  readonly searchWord: string
}

export const seed = Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  const gen = generator(42)

  // Through the capture pipeline: the owner, the account, and real captures signed in as it.
  const { user } = yield* ownerFixture
  const userId = user.id
  const accounts = yield* Accounts
  yield* accounts.create(userId, accountInput(VIEWER.handle))
  yield* ingest(userId, [
    responseRecord("HomeTimeline"),
    responseRecord("TweetDetail"),
    responseRecord("NotificationsTimeline"),
    responseRecord("UserOriginalsTimeline"),
    ...browsingRecords("seen"),
    ...browsingRecords("ui")
  ])
  const account = (yield* accounts.list(userId))[0]!
  const end = Date.now() - HOUR
  const owner: Owner = {
    userId,
    accountId: account.id,
    me: account.xUserId ?? XUserId.make(VIEWER.id),
    yearStart: end - VOLUME.days * DAY,
    end
  }

  const crowd = yield* seedPeople(owner, gen)
  const postsOf = posting(owner, gen, crowd)
  let today: DayPosts | undefined
  for (let index = 0; index < VOLUME.days; index++) {
    const day = { index, start: owner.yearStart + index * DAY }
    const posts = yield* postsOf(day)
    const lastCapture = yield* seedBrowsing(owner, gen, crowd, day, posts)
    yield* seedResults(owner, gen, day, posts, lastCapture)
    yield* seedAgent(owner, gen, day, posts)
    today = posts
  }

  // Who answered whom over 30 days, as the nightly sweep keeps it.
  yield* (yield* PeopleStats).refresh(userId, account.id)

  // The intent log Core prunes after 30 days: a month of acknowledged parses, beside the real captures' intents.
  yield* sql`
    INSERT INTO job_outbox (installation, owner_id, revision, job, operation_key, digest, request, acknowledged)
    SELECT o.installation, o.owner_id, 1, 'capture.parse', md5(n::text) || md5(n::text), sha256(n::text::bytea),
      jsonb_build_object('job', 'capture.parse', 'version', 1, 'key', md5(n::text), 'input', jsonb_build_object('capture', n)),
      ${end}::bigint - n * 12000
    FROM (SELECT installation, owner_id FROM job_outbox LIMIT 1) o, generate_series(1, 30 * ${VOLUME.capturesPerDay}) n`

  // Production's planner works from the statistics autovacuum keeps; a bulk load has none until it runs.
  yield* sql`VACUUM ANALYZE`

  return {
    userId,
    account,
    ownPost: today!.own[0]!.id,
    replyToOwn: today!.toOwn[0]!.id,
    recentPosts: today!.served.slice(-50).map((post) => post.id),
    handles: Array.from({ length: 20 }, (_, n) => crowd.handleOf(n * 50)),
    searchWord: "postgres7"
  } satisfies Seeded
})
