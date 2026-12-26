/**
 * How Settings words what it shows: when something last happened, what a device may do, quiet hours, cycles and the
 * alerts Telegram sends.
 * @stability unstable
 * @since 0.0.1
 */
import type { Scope } from "@envoyos/tide-domain/Auth"
import type { CycleTrigger } from "@envoyos/tide-domain/cycles/Cycle"
import type { AlertKind } from "@envoyos/tide-domain/notifications/Notification"
import type { Format } from "@envoyos/tide-ui/format"

import { appName } from "../../../lib/session/identity.ts"

/**
 * How long ago `at` was, as a sentence's end: "just now", "3 hours ago", "2 days ago".
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const agoWords = (at: Date, now: Date, format: Format): string =>
  now.getTime() - at.getTime() < 60_000 ? "just now" : format.ago(at, now)

const SCOPE_WORDS: Readonly<Record<Scope, string>> = {
  read: "reads",
  write: "writes",
  ingest: "uploads captures",
  admin: "manages",
  ask: `asks ${appName}`
}

/**
 * What a device token may do, as a short sentence: "Reads and writes", "Uploads captures".
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const scopeWords = (scopes: ReadonlyArray<Scope>): string => {
  const words = (["read", "write", "ingest", "admin", "ask"] as const).filter((scope) => scopes.includes(scope))
    .map((scope) => SCOPE_WORDS[scope])
  const sentence = words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`

  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

/**
 * What started a cycle, as Settings says it.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const TRIGGERS: Readonly<Record<CycleTrigger, string>> = {
  automation: "Scheduled",
  manual: "Asked for",
  chat: "In a conversation",
  fallback: `${appName}'s fallback`,
  weekly: "Weekly review"
}

/**
 * A cycle's length: "4 min", "under a minute"; `null` while it runs or when it was left unfinished.
 * @stability unstable
 * @category formatting
 * @since 0.0.1
 */
export const cycleLength = (startedAt: Date, finishedAt: Date | null): string | null => {
  if (finishedAt === null) return null

  const minutes = Math.round((finishedAt.getTime() - startedAt.getTime()) / 60_000)

  return minutes < 1 ? "under a minute" : `${minutes} min`
}

/**
 * The alerts Telegram can send, each turned on or off, in the order Settings lists them.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ALERTS: ReadonlyArray<{ readonly kind: AlertKind; readonly label: string; readonly detail?: string }> = [
  { kind: "reminder", label: "Scheduled post reminders" },
  { kind: "replyWindow", label: "Reply windows", detail: "When someone in your circles posts." },
  { kind: "brief", label: "Morning brief" },
  { kind: "milestone", label: "Post and follower milestones" },
  { kind: "captureNudge", label: "Inactive captures" },
  { kind: "agent", label: "Messages from your agent" },
  { kind: "xChanged", label: "X data interruptions", detail: `When ${appName} loses or regains access to X data.` },
  { kind: "missedCycle", label: "Missed cycles" },
  { kind: "spend", label: "Daily or monthly budget reached" },
  { kind: "healthFlag", label: "Account health", detail: "Sudden changes in reach, posting or follows." },
  { kind: "match", label: "Uncertain post matches" },
  { kind: "learned", label: "New memories" },
  { kind: "proposals", label: "Pending memory proposals", detail: "Weekly, for proposals over three days old." }
]

/**
 * The bot's commands, in the order its menu lists them, each with what it does.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const TELEGRAM_COMMANDS: ReadonlyArray<{ readonly command: string; readonly does: string }> = [
  { command: "/app tide home", does: "What's open on each account, with a link to Suggestions." },
  { command: "/app tide ask", does: "Starts a new conversation." },
  { command: "/app tide waiting", does: "The people waiting for your reply." },
  { command: "/app tide memory", does: "Proposals to accept or reject." },
  { command: "/app tide pause 2h", does: "Mutes pings and alerts for two hours. Use /app tide pause off to resume." },
  { command: "/app tide spend", does: "What the models spent today and this month." },
  { command: "/app tide help", does: "What the bot does." }
]

const HOUR = 3_600_000

/**
 * How long Telegram can be paused for, from the pause menu.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const PAUSES: ReadonlyArray<{ readonly label: string; readonly hours: number }> = [
  { label: "For an hour", hours: 1 },
  { label: "For 8 hours", hours: 8 },
  { label: "For a day", hours: 24 },
  { label: "For a week", hours: 7 * 24 }
]

/**
 * When a pause of `hours` from `now` ends.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const pauseEnd = (now: number, hours: number): Date => new Date(now + hours * HOUR)
