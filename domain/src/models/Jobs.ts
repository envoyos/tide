/**
 * The server's model jobs: which model each runs on, how long its prompt caches, and the tier that decides when it
 * stops as spend nears the caps.
 *
 * @since 0.0.1
 */
import * as Schema from "effect/Schema"

/**
 * Every job the server's models run. Owner-facing ones first, then proactive, then deferrable.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const ModelJob = Schema.Literals([
  "ask",
  "askTitle",
  "askNotes",
  "screenshotRead",
  "draftCheck",
  "matchJudge",
  "morningBrief",
  "windowTriage",
  "windowDraft",
  "feedbackReasons",
  "driftTriage",
  "tagger",
  "personSummary",
  "healthExplain",
  "lightRefresh"
])

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type ModelJob = typeof ModelJob.Type

/**
 * When a job stops as spend nears the caps: 1 deferrable, 2 proactive, 3 owner-facing.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type JobTier = 1 | 2 | 3

/**
 * What one job is: its tier, its model (`draft` is Sonnet, `small` Haiku), its cache's lifetime, and how Settings → AI
 * words it.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface JobInfo {
  readonly tier: JobTier
  readonly role: "draft" | "small"
  readonly cacheTtl: "5m" | "1h"
  readonly label: string
  readonly description: string
}

/**
 * Every job, by name.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const JOBS: Readonly<Record<ModelJob, JobInfo>> = {
  ask: {
    tier: 3,
    role: "draft",
    cacheTtl: "1h",
    label: "Ask tide",
    description: "Answers what you ask about a post, with angles to reply or quote."
  },
  askTitle: {
    tier: 3,
    role: "small",
    cacheTtl: "5m",
    label: "Names for your asks",
    description: "Names each conversation after its first message."
  },
  askNotes: {
    tier: 3,
    role: "small",
    cacheTtl: "5m",
    label: "Notes from your asks",
    description: "Offers to remember what you tell it, for you to accept."
  },
  screenshotRead: {
    tier: 3,
    role: "draft",
    cacheTtl: "1h",
    label: "Reading screenshots",
    description: "Reads a screenshot of a post you send into its author and text."
  },
  draftCheck: {
    tier: 3,
    role: "small",
    cacheTtl: "5m",
    label: "Check with tide",
    description: "Reads a draft against your preferences and lessons before you post it."
  },
  matchJudge: {
    tier: 3,
    role: "small",
    cacheTtl: "5m",
    label: "Matching your posts",
    description: "Decides which post a suggestion became when the text alone isn't sure."
  },
  morningBrief: {
    tier: 3,
    role: "small",
    cacheTtl: "5m",
    label: "Morning brief",
    description: "Writes the day's brief in a few plain lines."
  },
  windowTriage: {
    tier: 2,
    role: "small",
    cacheTtl: "5m",
    label: "Reply windows",
    description: "Spots a fresh post from someone in your circles worth answering now."
  },
  windowDraft: {
    tier: 2,
    role: "draft",
    cacheTtl: "1h",
    label: "Reply window drafts",
    description: "Drafts two angles for a reply window and pings you."
  },
  feedbackReasons: {
    tier: 2,
    role: "small",
    cacheTtl: "5m",
    label: "Why you skip and edit",
    description: "Reads likely reasons from a skip or an edit, and proposes lessons from patterns."
  },
  driftTriage: {
    tier: 2,
    role: "draft",
    cacheTtl: "5m",
    label: "When X changes",
    description: "Says what moved when captures from X stop reading."
  },
  tagger: {
    tier: 1,
    role: "small",
    cacheTtl: "5m",
    label: "Tags for your posts",
    description: "Tags your posts and drafts by hook, format and topic, nightly."
  },
  personSummary: {
    tier: 1,
    role: "small",
    cacheTtl: "5m",
    label: "Who they are",
    description: "Proposes a short summary of people in your circles, weekly."
  },
  healthExplain: {
    tier: 1,
    role: "draft",
    cacheTtl: "5m",
    label: "Account health",
    description: "Explains what moved when an account's health flags a change."
  },
  lightRefresh: {
    tier: 1,
    role: "draft",
    cacheTtl: "5m",
    label: "Fallback cycle",
    description: "Drafts mention replies when no cycle has run for a while, if the fallback is on."
  }
}

/**
 * Where a tier stops: its share of the day's and the month's cap.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const TIER_STOPS: Readonly<Record<JobTier, { readonly day: number; readonly month: number }>> = {
  1: { day: 0.6, month: 0.8 },
  2: { day: 0.85, month: 0.9 },
  3: { day: 1, month: 1 }
}

/**
 * Whether a job may run: `Ok`; `Deferred` (tiers 1 and 2) or `Stopped` (tier 3) until a cap resets; `Off` when the
 * models or the job are switched off.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const SpendCheck = Schema.Union([
  Schema.TaggedStruct("Ok", {}),
  Schema.TaggedStruct("Deferred", { until: Schema.Literals(["tomorrow", "nextMonth"]) }),
  Schema.TaggedStruct("Stopped", { until: Schema.Literals(["tomorrow", "nextMonth"]) }),
  Schema.TaggedStruct("Off", {})
]).annotate({ identifier: "@envoyos/tide-domain/models/Jobs/SpendCheck" })

/**
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type SpendCheck = typeof SpendCheck.Type

/**
 * Whether `job` may run, from the day's and month's spend and caps (micro-dollars) and the switches. Switched off is
 * `Off` before any cap is read; the month is checked first, so its reset wins when both are spent.
 *
 * **Example** (A deferrable job at 60% of the day)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { checkSpend } from "@envoyos/tide-domain/models/Jobs"
 *
 * const check = checkSpend({ job: "tagger", on: true, day: { spent: 60, cap: 100 }, month: { spent: 60, cap: 1000 } })
 * assert.deepStrictEqual(check, { _tag: "Deferred", until: "tomorrow" })
 * ```
 *
 * @stability unstable
 * @category checks
 * @since 0.0.1
 */
export const checkSpend = (input: {
  readonly job: ModelJob
  readonly on: boolean
  readonly day: { readonly spent: number; readonly cap: number }
  readonly month: { readonly spent: number; readonly cap: number }
}): SpendCheck => {
  if (!input.on) return { _tag: "Off" }
  const { tier } = JOBS[input.job]
  const stops = TIER_STOPS[tier]
  const until = input.month.spent >= input.month.cap * stops.month
    ? "nextMonth" as const
    : input.day.spent >= input.day.cap * stops.day
    ? "tomorrow" as const
    : null
  if (until === null) return { _tag: "Ok" }
  return tier === 3 ? { _tag: "Stopped", until } : { _tag: "Deferred", until }
}
