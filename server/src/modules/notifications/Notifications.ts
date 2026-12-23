import { InstalledSession } from "@envoyos/runtime/Installed"
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { type AccountId, UserId } from "@envoyos/tide-domain/Ids"
import { heldBack, type NotificationKind, sendableAt } from "@envoyos/tide-domain/notifications/Notification"
import type { TelegramAction } from "@envoyos/tide-domain/telegram/Actions"
import { dayOf } from "@envoyos/tide-domain/time/LocalClock"
import { and, count, eq, gt, isNotNull, isNull, lte, or } from "drizzle-orm"
import { Option } from "effect"
import * as ChatThread from "effect/chat/ChatThread"
import * as ChatUi from "effect/chat/ChatUi"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Layer from "effect/Layer"
import { createHash } from "node:crypto"
import { fromUUID } from "typeid-js"
import { AppConfig } from "../../config/AppConfig.ts"
import { Database } from "../../platform/db/Database.ts"
import { UserSettings } from "../settings/UserSettings.ts"
import { Messenger } from "../telegram/Messenger.ts"
import { TelegramActions } from "../telegram/TelegramActions.ts"
import { TelegramLinks } from "../telegram/TelegramLinks.ts"
import { users } from "../users/tables.ts"
import { notificationLog } from "./tables.ts"

/**
 * The chat platform tide's messages go to.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const TELEGRAM = "telegram"

const destinations: Partial<Record<NotificationKind, string>> = {
  brief: "/home",
  learned: "/settings/memory",
  proposals: "/settings/memory",
  captureNudge: "/settings/extension",
  xChanged: "/settings/extension",
  missedCycle: "/settings/agent",
  spend: "/settings/ai",
  healthFlag: "/growth/health",
  agent: "/suggestions"
}

/**
 * A message for one user: its kind and key (sent once), the account it is about, and its content.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Message {
  readonly kind: NotificationKind
  readonly key: string
  readonly accountId: AccountId | null
  readonly markdown: string
  readonly actions?: ReadonlyArray<ChatUi.Action> | undefined
  readonly buttons?: ReadonlyArray<{
    readonly label: string
    readonly action: TelegramAction
    readonly windowEnds?: DateTime.Utc | undefined
  }>
  readonly images?: ReadonlyArray<string>
}

/**
 * What became of a message.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Outcome =
  | { readonly _tag: "Sent"; readonly chatId: string; readonly messageId: string }
  | { readonly _tag: "Held"; readonly reason: "quiet" | "off" | "muted" | "dailyCap" | "kindCap" }
  | { readonly _tag: "Duplicate" }
  | { readonly _tag: "NotLinked" }

/**
 * Deliver to the installation owner's inbox. A paired Telegram link also enables replies.
 * Tide applies per-kind preferences and limits before claiming a deduplication key.
 * The issuer decides which channels receive the alert.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Notifications extends Context.Service<Notifications, {
  readonly recipients: Effect.Effect<ReadonlyArray<UserId>>
  readonly send: (userId: UserId, message: Message) => Effect.Effect<Outcome, Unavailable>
  /** The user's messages so far on their day, in all and by kind. */
  readonly sentToday: (userId: UserId) => Effect.Effect<{
    readonly total: number
    readonly byKind: Partial<Record<NotificationKind, number>>
  }>
  /** Whether a key was sent already. */
  readonly wasSent: (userId: UserId, key: string) => Effect.Effect<boolean>
}>()("@envoyos/tide-server/Notifications") {
  static readonly layer = Layer.effect(
    Notifications,
    Effect.gen(function*() {
      const db = yield* Database
      const chat = yield* Messenger
      const telegram = yield* TelegramActions
      const { publicOrigin } = yield* AppConfig
      const links = yield* TelegramLinks
      const settings = yield* UserSettings
      const owner = (userId: UserId) => userId as `user_${string}`

      const installedOwner = Effect.gen(function*() {
        const session = yield* Effect.serviceOption(InstalledSession)
        if (Option.isSome(session) && session.value.actor.kind === "owner") {
          return UserId.make(fromUUID(session.value.actor.id, "user"))
        }
      })
      const recipients = Effect.gen(function*() {
        const userId = yield* installedOwner
        if (!userId) return []
        const [user] = yield* db.select({ id: users.id }).from(users).where(eq(users.id, owner(userId))).pipe(
          Effect.orDie
        )
        return user ? [userId] : []
      })
      // A hard stop cannot run the finalizer. Let the next sender reclaim an abandoned delivery after five minutes.
      const liveClaim = (now: DateTime.Utc) =>
        or(
          isNotNull(notificationLog.messageId),
          gt(notificationLog.sentAt, DateTime.subtract(now, { minutes: 5 }))
        )
      const countDay = Effect.fnUntraced(function*(userId: UserId, day: string) {
        const rows = yield* db.select({ kind: notificationLog.kind, n: count() }).from(notificationLog).where(
          and(eq(notificationLog.userId, owner(userId)), eq(notificationLog.day, day), liveClaim(yield* DateTime.now))
        ).groupBy(notificationLog.kind).pipe(Effect.orDie)
        const byKind: Partial<Record<NotificationKind, number>> = {}
        for (const row of rows) byKind[row.kind] = row.n
        // Tests and reminders bypass the daily cap, so they don't use it up either.
        const capped = rows.filter((row) => row.kind !== "test" && row.kind !== "reminder")
        return { total: capped.reduce((sum, row) => sum + row.n, 0), byKind }
      })

      const sentToday = Effect.fn("Notifications.sentToday")(function*(userId: UserId) {
        const clock = yield* settings.get(userId)
        return yield* countDay(userId, dayOf((yield* DateTime.now).epochMilliseconds, clock.timeZone))
      })

      const wasSent = Effect.fn("Notifications.wasSent")(function*(userId: UserId, key: string) {
        const [row] = yield* db.select({ key: notificationLog.key }).from(notificationLog).where(
          and(eq(notificationLog.userId, owner(userId)), eq(notificationLog.key, key), liveClaim(yield* DateTime.now))
        ).pipe(Effect.orDie)
        return row !== undefined
      })

      const release = (userId: UserId, key: string, started: DateTime.Utc) =>
        db.delete(notificationLog).where(
          and(
            eq(notificationLog.userId, owner(userId)),
            eq(notificationLog.key, key),
            eq(notificationLog.sentAt, started),
            isNull(notificationLog.messageId)
          )
        )
          .pipe(Effect.orDie)

      const send = Effect.fn("Notifications.send")(function*(userId: UserId, message: Message) {
        const link = (yield* links.ofUser(userId)) ??
          (message.kind !== "test" && (yield* installedOwner) === userId ? { chatId: "inbox" } : undefined)
        if (link === undefined) return { _tag: "NotLinked" } as const

        const now = yield* DateTime.now
        const user = yield* settings.get(userId)
        const day = dayOf(now.epochMilliseconds, user.timeZone)
        if (message.kind !== "test") {
          const clock = { ...user, pausedUntil: user.notifications.pausedUntil }
          if (message.kind !== "reminder" && DateTime.isGreaterThan(sendableAt(clock, now), now)) {
            return { _tag: "Held", reason: "quiet" } as const
          }
          const held = heldBack(user.notifications, message, yield* countDay(userId, day))
          if (held !== null) return { _tag: "Held", reason: held } as const
        }

        yield* db.delete(notificationLog).where(and(
          eq(notificationLog.userId, owner(userId)),
          eq(notificationLog.key, message.key),
          isNull(notificationLog.messageId),
          lte(notificationLog.sentAt, DateTime.subtract(now, { minutes: 5 }))
        )).pipe(Effect.orDie)
        // Claimed before it goes, so two runs never send one key twice.
        const claimed = yield* db.insert(notificationLog).values({
          userId: owner(userId),
          key: message.key,
          kind: message.kind,
          accountId: message.accountId as `account_${string}` | null,
          day,
          chatId: link.chatId,
          messageId: null,
          sentAt: now
        }).onConflictDoNothing().returning({ key: notificationLog.key }).pipe(Effect.orDie)
        if (claimed.length === 0) return { _tag: "Duplicate" } as const

        // Until the post returns, any failure, defect or interruption frees the key. The host deduplicates a retry by
        // `dedupe`, so a later send can't deliver the message twice.
        const posted = yield* Effect.gen(function*() {
          // Mint only after the key is claimed. Held and duplicate alerts never leave usable buttons behind.
          const actions: Array<ChatUi.Action> = [...message.actions ?? []]
          for (const [index, id] of (message.images ?? []).entries()) {
            actions.push(
              ChatUi.linkButton({
                label: "Image " + (index + 1),
                url: new URL("/images/" + encodeURIComponent(id), publicOrigin).href
              })
            )
          }
          const path = destinations[message.kind]
          if (path !== undefined) {
            actions.push(ChatUi.linkButton({
              label: message.kind === "brief" ? "Open Home" : "Open",
              url: new URL(path, publicOrigin).href
            }))
          }
          for (const button of message.buttons ?? []) {
            actions.push(yield* telegram.button(userId, button.action, button.label, { windowEnds: button.windowEnds }))
          }

          const dedupe = "alert." + createHash("sha256").update(message.key).digest("hex")

          yield* db.update(notificationLog).set({
            dedupe,
            preview: link.chatId === "inbox" ? null : { markdown: message.markdown, actions }
          }).where(
            and(
              eq(notificationLog.userId, owner(userId)),
              eq(notificationLog.key, message.key),
              eq(notificationLog.sentAt, now)
            )
          ).pipe(Effect.orDie)

          return yield* chat.post(ChatThread.make(TELEGRAM, link.chatId), {
            markdown: message.markdown,
            notification: { dedupe, category: message.kind },
            ...(actions.length === 0 ? {} : { actions })
          }).pipe(
            Effect.mapError((error) =>
              new Unavailable({ dependency: "telegram", retryAfterSeconds: error.retry === "retry" ? 60 : null })
            )
          )
        }).pipe(Effect.onExit((exit) => Exit.isSuccess(exit) ? Effect.void : release(userId, message.key, now)))

        yield* db.update(notificationLog).set({ messageId: posted.id }).where(
          and(
            eq(notificationLog.userId, owner(userId)),
            eq(notificationLog.key, message.key),
            eq(notificationLog.sentAt, now)
          )
        ).pipe(Effect.orDie)
        return { _tag: "Sent", chatId: link.chatId, messageId: posted.id } as const
      })

      return Notifications.of({ recipients, send, sentToday, wasSent })
    })
  )
}
