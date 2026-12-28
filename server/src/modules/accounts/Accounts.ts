import {
  Account,
  type AccountChanges,
  type AccountInput,
  Handle,
  nextColour
} from "@envoyos/tide-domain/accounts/Account"
import { Conflict, NotFound } from "@envoyos/tide-domain/Errors"
import { AccountId, type UserId, type XUserId } from "@envoyos/tide-domain/Ids"
import { and, asc, count, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Schema from "effect/Schema"
import { typeid } from "typeid-js"
import { AppConfig } from "../../config/AppConfig.ts"
import { Database, type Transaction } from "../../platform/db/Database.ts"
import { conversations } from "../ask/tables.ts"
import { AuditLog, type Client } from "../audit/AuditLog.ts"
import { experiments } from "../experiments/tables.ts"
import { memory } from "../memory/tables.ts"
import { suggestions } from "../suggestions/tables.ts"
import { telegramThreads } from "../telegram/tables.ts"
import { users } from "../users/tables.ts"
import { accounts } from "./tables.ts"

const toAccount = (row: typeof accounts.$inferSelect) =>
  new Account({
    id: row.id,
    userId: row.userId,
    xUserId: row.xUserId,
    handle: row.handle,
    colour: row.colour,
    role: row.role,
    verifiedAt: row.verifiedAt,
    createdAt: row.createdAt,
    archivedAt: row.archivedAt
  })

/**
 * The X accounts a user manages.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Accounts extends Context.Service<Accounts, {
  /** The user's active accounts, oldest first; with `archived`, the archived ones as well (`include`) or alone (`only`). */
  readonly list: (
    userId: UserId,
    options?: { readonly archived?: "include" | "only" | undefined }
  ) => Effect.Effect<ReadonlyArray<Account>>
  readonly get: (userId: UserId, id: AccountId) => Effect.Effect<Account, NotFound>
  /** Adds an account: refused when the user already has it (`accountExists`) or has as many as they may. */
  readonly create: (userId: UserId, input: AccountInput) => Effect.Effect<Account, Conflict>
  readonly update: (
    userId: UserId,
    id: AccountId,
    changes: AccountChanges
  ) => Effect.Effect<Account, NotFound | Conflict>
  /** Archives an account: its history stays, it gets no suggestions or reminders. Archiving twice keeps the first. */
  readonly archive: (userId: UserId, id: AccountId) => Effect.Effect<Account, NotFound>
  /** Restores an archived account, checked like a new one. */
  readonly restore: (userId: UserId, id: AccountId) => Effect.Effect<Account, NotFound | Conflict>
  /** Deletes an account and, through every table's reference, everything captured for it. */
  readonly remove: (userId: UserId, id: AccountId, client: Client) => Effect.Effect<void, NotFound>
  /**
   * Learns X's id of the user's active account `handle` (any case), when it has none yet: the first capture that sees
   * it. Returns the account, or nothing when the user has no such account.
   */
  readonly identify: (userId: UserId, handle: string, xUserId: XUserId) => Effect.Effect<Account | undefined>
  /**
   * Marks the user's active account with X id `xUserId` verified, once: the user's own extension captured while
   * signed in to X as it. Returns the account, or nothing when the user has no such account.
   */
  readonly verify: (userId: UserId, xUserId: XUserId, client: Client) => Effect.Effect<Account | undefined>
  /**
   * The user's active account for the X account `viewer` their own extension captured signed in as, inside the
   * caller's transaction: the one they have, or a new one added already verified (with the next free colour). Nothing
   * when they archived it (it stays archived), another active account has its handle, or they have as many accounts as
   * they may.
   */
  readonly adopt: (
    tx: Transaction,
    userId: UserId,
    viewer: { readonly xUserId: XUserId; readonly handle: string },
    client: Client
  ) => Effect.Effect<Account | undefined>
}>()("@envoyos/tide-server/Accounts") {
  static readonly layer = Layer.effect(
    Accounts,
    Effect.gen(function*() {
      const db = yield* Database
      const audit = yield* AuditLog
      const { limits } = yield* AppConfig
      const owned = (userId: UserId, id: AccountId) => and(eq(accounts.userId, userId), eq(accounts.id, id))
      const active = (userId: UserId) => and(eq(accounts.userId, userId), isNull(accounts.archivedAt))
      const notFound = (id: AccountId) => new NotFound({ resource: "account", id })

      // With the user's row locked, so two changes at once can't both pass the limit or add the same account.
      const lockUser = (tx: Transaction, userId: UserId) =>
        tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update")

      const isTaken = Effect.fnUntraced(function*(
        tx: Transaction,
        userId: UserId,
        account: { readonly handle: string; readonly xUserId: XUserId | null },
        except?: AccountId
      ) {
        const [taken] = yield* tx.select({ id: accounts.id }).from(accounts).where(and(
          active(userId),
          except === undefined ? undefined : ne(accounts.id, except),
          or(
            eq(sql`lower(${accounts.handle})`, account.handle.toLowerCase()),
            account.xUserId === null ? undefined : eq(accounts.xUserId, account.xUserId)
          )
        )).limit(1)
        return taken !== undefined
      })

      const isFull = Effect.fnUntraced(function*(tx: Transaction, userId: UserId) {
        const [live] = yield* tx.select({ n: count() }).from(accounts).where(active(userId))
        return (live?.n ?? 0) >= limits.accountsPerUser
      })

      const list = Effect.fn("Accounts.list")(function*(userId: UserId, options: {
        readonly archived?: "include" | "only" | undefined
      } = {}) {
        const rows = yield* db.select().from(accounts).where(
          options.archived === undefined
            ? active(userId)
            : and(eq(accounts.userId, userId), options.archived === "only" ? isNotNull(accounts.archivedAt) : undefined)
        ).orderBy(asc(accounts.id))
        return rows.map(toAccount)
      }, Effect.orDie)

      const get = Effect.fn("Accounts.get")(function*(userId: UserId, id: AccountId) {
        const [row] = yield* db.select().from(accounts).where(owned(userId, id)).pipe(Effect.orDie)
        if (row === undefined) return yield* notFound(id)
        return toAccount(row)
      })

      const create = Effect.fn("Accounts.create")(function*(userId: UserId, input: AccountInput) {
        const result = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          yield* lockUser(tx, userId)
          if (yield* isFull(tx, userId)) return new Conflict({ reason: "accountLimit" })
          if (yield* isTaken(tx, userId, { handle: input.handle, xUserId: null })) {
            return new Conflict({ reason: "accountExists" })
          }
          const [row] = yield* tx.insert(accounts).values({
            userId,
            id: AccountId.make(typeid("account").toString()),
            handle: input.handle,
            colour: input.colour,
            role: input.role ?? "main",
            createdAt: yield* DateTime.now
          }).returning()
          return toAccount(row!)
        })).pipe(Effect.orDie)
        if (result instanceof Conflict) return yield* result
        return result
      })

      const update = Effect.fn("Accounts.update")(function*(userId: UserId, id: AccountId, changes: AccountChanges) {
        const result = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          yield* lockUser(tx, userId)
          const [current] = yield* tx.select().from(accounts).where(owned(userId, id))
          if (current === undefined) return notFound(id)
          if (
            changes.handle !== undefined && current.archivedAt === null &&
            (yield* isTaken(tx, userId, { handle: changes.handle, xUserId: null }, id))
          ) return new Conflict({ reason: "accountExists" })
          const [row] = yield* tx.update(accounts).set(changes).where(owned(userId, id)).returning()
          return toAccount(row!)
        })).pipe(Effect.orDie)
        if (result instanceof Account) return result
        return yield* result
      })

      const archive = Effect.fn("Accounts.archive")(function*(userId: UserId, id: AccountId) {
        const [row] = yield* db.update(accounts).set({ archivedAt: yield* DateTime.now })
          .where(and(owned(userId, id), isNull(accounts.archivedAt))).returning().pipe(Effect.orDie)
        if (row !== undefined) return toAccount(row)
        // Already archived (kept as it was), or not the user's.
        return yield* get(userId, id)
      })

      const restore = Effect.fn("Accounts.restore")(function*(userId: UserId, id: AccountId) {
        const result = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          yield* lockUser(tx, userId)
          const [current] = yield* tx.select().from(accounts).where(owned(userId, id))
          if (current === undefined) return notFound(id)
          if (current.archivedAt === null) return toAccount(current)
          if (yield* isFull(tx, userId)) return new Conflict({ reason: "accountLimit" })
          if (yield* isTaken(tx, userId, current, id)) return new Conflict({ reason: "accountExists" })
          const [row] = yield* tx.update(accounts).set({ archivedAt: null }).where(owned(userId, id)).returning()
          return toAccount(row!)
        })).pipe(Effect.orDie)
        if (result instanceof Account) return result
        return yield* result
      })

      const remove = Effect.fn("Accounts.remove")(function*(userId: UserId, id: AccountId, client: Client) {
        const deleted = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          // Deleting an account cascades to its rows. Other rows of the user may point at its conversations and
          // memory: a chat, a suggestion kept from its conversation, an entry superseding its entry, an experiment's
          // lesson. They stay, and lose only the link. Suggestions' experiments and reply windows' suggestions always
          // share their account, so the cascade takes them together.
          const itsConversations = tx.select({ id: conversations.id }).from(conversations).where(and(
            eq(conversations.userId, userId),
            eq(conversations.accountId, id)
          ))
          const itsMemory = tx.select({ id: memory.id }).from(memory).where(and(
            eq(memory.userId, userId),
            eq(memory.accountId, id)
          ))
          yield* tx.update(telegramThreads).set({ conversationId: null }).where(and(
            eq(telegramThreads.userId, userId),
            inArray(telegramThreads.conversationId, itsConversations)
          ))
          yield* tx.update(suggestions).set({ conversationId: null }).where(and(
            eq(suggestions.userId, userId),
            inArray(suggestions.conversationId, itsConversations)
          ))
          yield* tx.update(memory).set({ supersedes: null }).where(and(
            eq(memory.userId, userId),
            inArray(memory.supersedes, itsMemory)
          ))
          yield* tx.update(experiments).set({ lessonId: null }).where(and(
            eq(experiments.userId, userId),
            inArray(experiments.lessonId, itsMemory)
          ))

          const deleted = yield* tx.delete(accounts).where(owned(userId, id)).returning({ handle: accounts.handle })
          for (const account of deleted) {
            yield* audit.record(tx, { userId, kind: "accountDeleted", summary: `Deleted @${account.handle}`, client })
          }
          return deleted.length
        })).pipe(Effect.orDie)
        if (deleted === 0) return yield* notFound(id)
      })

      const identify = Effect.fn("Accounts.identify")(function*(userId: UserId, handle: string, xUserId: XUserId) {
        const [row] = yield* db.update(accounts).set({ xUserId }).where(and(
          active(userId),
          eq(sql`lower(${accounts.handle})`, handle.toLowerCase()),
          isNull(accounts.xUserId)
        )).returning().pipe(Effect.orDie)
        return row === undefined ? undefined : toAccount(row)
      })

      const verify = Effect.fn("Accounts.verify")(function*(userId: UserId, xUserId: XUserId, client: Client) {
        const now = yield* DateTime.now
        return yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const [newly] = yield* tx.update(accounts).set({ verifiedAt: now }).where(and(
            active(userId),
            eq(accounts.xUserId, xUserId),
            isNull(accounts.verifiedAt)
          )).returning()
          if (newly !== undefined) {
            yield* audit.record(tx, { userId, kind: "accountVerified", summary: `Verified @${newly.handle}`, client })
            return toAccount(newly)
          }
          const [already] = yield* tx.select().from(accounts).where(and(
            active(userId),
            eq(accounts.xUserId, xUserId),
            isNotNull(accounts.verifiedAt)
          ))
          return already === undefined ? undefined : toAccount(already)
        })).pipe(Effect.orDie)
      })

      const adopt = Effect.fn("Accounts.adopt")(function*(
        tx: Transaction,
        userId: UserId,
        viewer: { readonly xUserId: XUserId; readonly handle: string },
        client: Client
      ) {
        // The handle comes from a capture: one X wouldn't allow can't name an account.
        const handle = viewer.handle
        if (!Schema.is(Handle)(handle)) return undefined
        yield* lockUser(tx, userId)
        const mine = yield* tx.select().from(accounts).where(and(
          eq(accounts.userId, userId),
          or(eq(accounts.xUserId, viewer.xUserId), eq(sql`lower(${accounts.handle})`, viewer.handle.toLowerCase()))
        ))
        const same = mine.find((row) => row.archivedAt === null && row.xUserId === viewer.xUserId)
        if (same !== undefined) return toAccount(same)
        if (mine.length > 0 || (yield* isFull(tx, userId))) return undefined

        const taken = yield* tx.select({ colour: accounts.colour }).from(accounts).where(active(userId))
        const now = yield* DateTime.now
        const [row] = yield* tx.insert(accounts).values({
          userId,
          id: AccountId.make(typeid("account").toString()),
          xUserId: viewer.xUserId,
          handle,
          colour: nextColour(taken.map((account) => account.colour)),
          verifiedAt: now,
          createdAt: now
        }).returning()
        yield* audit.record(tx, { userId, kind: "accountVerified", summary: `Added @${viewer.handle}`, client })
        return toAccount(row!)
      }, Effect.orDie)

      return Accounts.of({ list, get, create, update, archive, restore, remove, identify, verify, adopt })
    })
  )
}
