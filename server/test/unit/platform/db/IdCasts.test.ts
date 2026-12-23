import { assert, it } from "@effect/vitest"
import { readdirSync, readFileSync } from "node:fs"
import * as Path from "node:path"

const source = Path.join(import.meta.dirname, "../../../../src")

// A cast to an ID's template type skips the branded column, so a value of the wrong kind reaches the query.
const idCast = /as `[a-z]+_\$\{string\}`/g

// The casts left at each file, to be removed by the wave that brands its columns. Lower a count as casts go; delete
// the entry when it reaches zero. Never raise one.
const allowed: Record<string, number> = {
  "modules/accounts/AccountOverviews.ts": 3,
  "modules/accounts/Accounts.ts": 13,
  "modules/activity/Activity.ts": 1,
  "modules/activity/ActivityLog.ts": 2,
  "modules/alerts/Alerts.ts": 1,
  "modules/alerts/DriftAlerts.ts": 1,
  "modules/alerts/DriftTriage.ts": 2,
  "modules/analytics/Analytics.ts": 3,
  "modules/ask/Conversations.ts": 11,
  "modules/ask/Screenshots.ts": 6,
  "modules/audit/AuditLog.ts": 4,
  "modules/brief/MorningBrief.ts": 5,
  "modules/brief/MorningBriefText.ts": 1,
  "modules/capture/CaptureDiff.ts": 1,
  "modules/capture/CaptureParsing.ts": 6,
  "modules/capture/CaptureRestore.ts": 4,
  "modules/capture/Captures.ts": 6,
  "modules/capture/Rebuilds.ts": 6,
  "modules/cycles/Cycles.ts": 10,
  "modules/cycles/LightRefresh.ts": 2,
  "modules/devices/Devices.ts": 11,
  "modules/engagement/Engagement.ts": 1,
  "modules/experiments/ExperimentArms.ts": 5,
  "modules/experiments/Experiments.ts": 12,
  "modules/feeds/Feeds.ts": 7,
  "modules/health/HealthDaily.ts": 7,
  "modules/health/HealthExplain.ts": 4,
  "modules/library/Library.ts": 9,
  "modules/mcp/References.ts": 2,
  "modules/mcp/tools/ReadHandlers.ts": 2,
  "modules/media/StoredMedia.ts": 3,
  "modules/memory/Evidence.ts": 4,
  "modules/memory/Memory.ts": 15,
  "modules/memory/MemoryContext.ts": 9,
  "modules/memory/MemoryReads.ts": 5,
  "modules/mentions/Mentions.ts": 4,
  "modules/notifications/Notifications.ts": 2,
  "modules/overlay/Overlay.ts": 1,
  "modules/people/Directory.ts": 5,
  "modules/people/People.ts": 11,
  "modules/people/PeopleLists.ts": 4,
  "modules/people/PeopleStats.ts": 12,
  "modules/plan/Plans.ts": 5,
  "modules/posts/PostCards.ts": 2,
  "modules/posts/Posts.ts": 7,
  "modules/publishing/Publishing.ts": 6,
  "modules/reminders/DeliverReminder.ts": 2,
  "modules/reminders/Reminders.ts": 5,
  "modules/results/Progress.ts": 2,
  "modules/results/Results.ts": 11,
  "modules/results/WhatWorks.ts": 7,
  "modules/review/Reviews.ts": 1,
  "modules/review/Routes.ts": 2,
  "modules/settings/UserSettings.ts": 2,
  "modules/suggestions/FeedbackReasons.ts": 5,
  "modules/suggestions/Posting.ts": 5,
  "modules/suggestions/Related.ts": 1,
  "modules/suggestions/SuggestionFeedback.ts": 2,
  "modules/suggestions/SuggestionMedia.ts": 8,
  "modules/suggestions/SuggestionMoves.ts": 9,
  "modules/suggestions/SuggestionTags.ts": 3,
  "modules/suggestions/Suggestions.ts": 21,
  "modules/tags/Tagger.ts": 1,
  "modules/tags/Tags.ts": 1,
  "modules/telegram/AskChat.ts": 2,
  "modules/telegram/Bot.ts": 1,
  "modules/telegram/BotReplies.ts": 1,
  "modules/telegram/TelegramActions.ts": 1,
  "modules/telegram/TelegramLinks.ts": 1,
  "modules/topics/Topics.ts": 1,
  "modules/trends/Trends.ts": 1,
  "modules/users/SampleAccount.ts": 3,
  "modules/users/Users.ts": 5,
  "modules/windows/ReplyWindows.ts": 8,
  "modules/windows/WindowClaims.ts": 3,
  "roles/Workers.ts": 1
}

it("casts no ID to its template type outside the files still listed", () => {
  const found = Object.fromEntries(
    readdirSync(source, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) =>
        [
          file.split(Path.sep).join("/"),
          readFileSync(Path.join(source, file), "utf8").match(idCast)?.length ?? 0
        ] as const
      )
      .filter(([, count]) => count > 0)
  )

  assert.deepStrictEqual(found, allowed)
})
