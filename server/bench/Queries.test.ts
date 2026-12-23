// The query benchmark: seeds a year for one account, runs each hot read the server makes through its service, and
// prints how PostgreSQL executed every statement. Run with `pnpm bench:queries`; it reports and never fails on a plan.
import { layer } from "@effect/vitest"
import { DeviceId } from "@envoyos/tide-domain/Ids"
import { SMART_LISTS } from "@envoyos/tide-domain/people/SmartLists"
import { Day } from "@envoyos/tide-domain/time/LocalClock"
import { Cause, Console, Effect, Exit } from "effect"
import { SqlClient } from "effect/sql"
import { AccountOverviews } from "../src/modules/accounts/AccountOverviews.ts"
import { ActivityLog } from "../src/modules/activity/ActivityLog.ts"
import { Alerts } from "../src/modules/alerts/Alerts.ts"
import { MorningBrief } from "../src/modules/brief/MorningBrief.ts"
import { Captures } from "../src/modules/capture/Captures.ts"
import { Cycles } from "../src/modules/cycles/Cycles.ts"
import { Feeds } from "../src/modules/feeds/Feeds.ts"
import { HealthDaily } from "../src/modules/health/HealthDaily.ts"
import { Library } from "../src/modules/library/Library.ts"
import { Memory } from "../src/modules/memory/Memory.ts"
import { Mentions } from "../src/modules/mentions/Mentions.ts"
import { Overlay } from "../src/modules/overlay/Overlay.ts"
import { Directory } from "../src/modules/people/Directory.ts"
import { PeopleLists } from "../src/modules/people/PeopleLists.ts"
import { PeopleStats } from "../src/modules/people/PeopleStats.ts"
import { Plans } from "../src/modules/plan/Plans.ts"
import { Progress } from "../src/modules/results/Progress.ts"
import { Results } from "../src/modules/results/Results.ts"
import { WhatWorks } from "../src/modules/results/WhatWorks.ts"
import { Suggestions } from "../src/modules/suggestions/Suggestions.ts"
import { SuggestionSummaries } from "../src/modules/suggestions/SuggestionSummaries.ts"
import { ReplyWindows } from "../src/modules/windows/ReplyWindows.ts"
import { responseRecord, upload } from "../test/fixtures/Captures.ts"
import { pillarsEntry } from "../test/fixtures/Memory.ts"
import { TestFeatures } from "../test/utils/TestFeatures.ts"
import { LARGE_SCAN, operationTable, planLog, type Statement, statementTable } from "./Plans.ts"
import { seed } from "./Seed.ts"
import { VOLUME } from "./seed/Generator.ts"

const device = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")

// Live services: the real clock for the services' time windows and the plan log's polling, and the real console.
layer(TestFeatures, { excludeTestServices: true })("query plans", (it) => {
  it.effect("a year of one account", () =>
    Effect.gen(function*() {
      const sql = yield* SqlClient.SqlClient
      const seeded = yield* seed
      const { userId, account } = seeded
      const id = account.id
      const today = Day.make(new Date().toISOString().slice(0, 10))
      const [
        overviews,
        activity,
        alerts,
        brief,
        captures,
        cycles,
        feeds,
        health,
        library,
        mentions,
        overlay,
        directory,
        lists,
        stats,
        plans,
        progress,
        results,
        works,
        suggestions,
        summaries,
        windows
      ] = [
        yield* AccountOverviews,
        yield* ActivityLog,
        yield* Alerts,
        yield* MorningBrief,
        yield* Captures,
        yield* Cycles,
        yield* Feeds,
        yield* HealthDaily,
        yield* Library,
        yield* Mentions,
        yield* Overlay,
        yield* Directory,
        yield* PeopleLists,
        yield* PeopleStats,
        yield* Plans,
        yield* Progress,
        yield* Results,
        yield* WhatWorks,
        yield* Suggestions,
        yield* SuggestionSummaries,
        yield* ReplyWindows
      ]
      const person = seeded.handles[0]!

      // Each read the web app, the extension, the agent's tools or a worker makes, as they make it.
      const calls: ReadonlyArray<readonly [string, Effect.Effect<unknown, unknown>]> = [
        ["Mentions.mentions", mentions.mentions(userId, { account: id })],
        ["Mentions.mentions unanswered", mentions.mentions(userId, { account: id, unanswered: true })],
        ["Mentions.notifications", mentions.notifications(userId, { account: id })],
        ["ActivityLog.timeline", activity.timeline(userId, { account: id })],
        ["ActivityLog.sessions", activity.sessions(userId, { account: id })],
        ["ActivityLog.reading", activity.reading(userId, { account: id })],
        ["ActivityLog.links", activity.links(userId, { account: id })],
        ["ActivityLog.searches", activity.searches(userId, { account: id })],
        ["ActivityLog.videos", activity.videos(userId, { account: id })],
        ["AccountOverviews.list", overviews.list(userId)],
        ["AccountOverviews.goal", overviews.goal(userId, id)],
        ["HealthDaily.today", health.today(userId)],
        ["HealthDaily.list", health.list(userId, { account: id, days: 28 })],
        ["HealthDaily.compute", health.compute(userId, id, today)],
        ["WhatWorks.byTag", works.byTag(userId, { account: id, days: 28 })],
        ["WhatWorks.sources", works.sources(userId, { account: id, days: 28 })],
        ["WhatWorks.bestTimes", works.bestTimes(userId, { account: id })],
        ["WhatWorks.repurposable", works.repurposable(userId, { account: id })],
        ["WhatWorks.outcomes", works.outcomes(userId, { account: id, days: 90 })],
        ["Results.posts", results.posts(userId, { account: id })],
        ["Results.post", results.post(userId, seeded.ownPost)],
        ["Results.patterns", results.patterns(userId, { account: id })],
        ["Results.audience", results.audience(userId, { account: id })],
        ["Results.growth", results.growth(userId, { account: id })],
        ["Progress.list", progress.list(userId, {})],
        ["Captures.health", captures.health(userId)],
        [
          "Captures.receive",
          Effect.suspend(() => captures.receive(userId, device, upload([responseRecord("HomeTimeline")])))
        ],
        ["Captures.resume", captures.resume(userId)],
        ["Captures.attributePending", captures.attributePending(userId)],
        ...SMART_LISTS.map((list) => [`PeopleLists.list ${list}`, lists.list(userId, list, { account: id })] as const),
        ["PeopleLists.counts", lists.counts(userId, id)],
        ["Directory.search", directory.search(userId, { q: "person_1" })],
        ["Directory.get", directory.get(userId, person)],
        ["Directory.history", directory.history(userId, person, { account: id })],
        ["PeopleStats.waiting", stats.waiting(userId, { account: id })],
        ["PeopleStats.refresh", stats.refresh(userId, id)],
        ["Overlay.read", overlay.read(userId, { postIds: seeded.recentPosts, handles: seeded.handles })],
        ["Library.feed", library.feed(userId, { account: id })],
        ["Library.search", library.search(userId, { q: seeded.searchWord })],
        ["Library.search liked", library.search(userId, { account: id, did: "liked" })],
        ["Library.get", library.get(userId, seeded.replyToOwn)],
        ["Library.thread", library.thread(userId, seeded.ownPost)],
        ["Library.trending", library.trending(userId, { account: id })],
        ["Library.saved", library.saved(userId, {})],
        ["Suggestions.list open", suggestions.list(userId, { account: id, statuses: ["proposed", "kept"] })],
        ["Suggestions.list posted", suggestions.list(userId, { account: id, statuses: ["posted"] })],
        ["SuggestionSummaries.summary", summaries.summary(userId, id)],
        ["Suggestions.expire", suggestions.expire(userId)],
        ["ReplyWindows.list", windows.list(userId, { account: id })],
        ["Cycles.list", cycles.list(userId, 20)],
        ["MorningBrief.facts", brief.facts(userId, id)],
        ["Plans.week", plans.week(userId, id)],
        ["Plans.timing", plans.timing(userId, { account: id, kind: "post" })],
        ["Feeds.mix", feeds.mix(userId, { account: id })],
        ["Feeds.trends", feeds.trends(userId, { account: id })],
        ["Feeds.recommendations", feeds.recommendations(userId, { account: id })],
        ["Feeds.niche", feeds.niche(userId, id)],
        ["Alerts.captureNudge", alerts.captureNudge(userId)],
        ["Alerts.milestones", alerts.milestones(userId)]
      ]

      const withPillars: ReadonlyArray<readonly [string, Effect.Effect<unknown, unknown>]> = [
        ["Results.patterns pillars", results.patterns(userId, { account: id })]
      ]

      // Counted, not read from the statistics, which lag a bulk load.
      const tables = (yield* sql<{ readonly table: string; readonly rows: number }>`
        SELECT relname AS table,
          (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I', relname), false, true, '')))[1]
            ::text::int AS rows
        FROM pg_stat_user_tables ORDER BY rows DESC`).filter((row) => row.rows > 0)
      const measure = yield* planLog
      const statements: Array<Statement> = []
      const failed = new Map<string, string>()
      const measureAll = Effect.fnUntraced(function*(each: typeof calls) {
        for (const [name, call] of each) {
          const run = Effect.tap(Effect.exit(call), (exit) =>
            Effect.sync(() => {
              if (Exit.isFailure(exit)) failed.set(name, Cause.pretty(exit.cause).split("\n")[0]!)
            }))
          statements.push(...yield* measure(name, run))
        }
      })
      yield* measureAll(calls)
      // The year has no brief; reads that match posts to the account's pillars run once more with three.
      yield* (yield* Memory).write(userId, { kind: "owner" }, pillarsEntry(id, ["postgres index", "agent", "release"]))
      yield* measureAll(withPillars)

      const slow = statements.filter((statement) => statement.ms >= 10).length
      const scanned =
        statements.filter((statement) => statement.seqScans.some((scan) => scan.rows >= LARGE_SCAN)).length
      yield* Console.log(
        [
          `Seeded ${VOLUME.days} days for one account. ${statements.length} statements from ${
            calls.length + withPillars.length
          } calls;`,
          `${slow} took 10 ms or more; ${scanned} read ${LARGE_SCAN} rows or more of a table whole (SEQ; seq: a smaller one).`,
          ...[...failed].map(([name, cause]) => `${name} failed: ${cause}`),
          "",
          "Rows: " + tables.map((row) => `${row.table} ${row.rows}`).join(", "),
          "",
          operationTable(statements),
          "",
          statementTable(statements)
        ].join("\n")
      )
    }))
})
