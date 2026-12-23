import type { Scope } from "@envoyos/tide-domain/Auth"
import { Device, NewDevice } from "@envoyos/tide-domain/devices/Device"
import { Pairing, PAIRING_MINUTES, type PairingCode, pairingCodeFrom } from "@envoyos/tide-domain/devices/Pairing"
import { Conflict, NotFound } from "@envoyos/tide-domain/Errors"
import { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { DeviceId, UserId } from "@envoyos/tide-domain/Ids"
import { and, count, desc, eq, gt, isNull, lte, or } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import { createHash, randomBytes } from "node:crypto"
import { typeid } from "typeid-js"
import { Database, type Transaction } from "../../platform/db/Database.ts"
import { AuditLog, type Client } from "../audit/AuditLog.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { users } from "../users/tables.ts"
import { devicePairings, devices } from "./tables.ts"

/**
 * How many live (unrevoked) devices a user may have.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const DEVICE_LIMIT = 20

/** A token lives this long past its last use; each use renews it. */
const TOKEN_LIFETIME = Duration.days(30)

/** An inactive device stays listed this long after it was revoked or expired. */
const LISTED_AFTER_INACTIVE = Duration.days(30)

const digest = (value: string) => createHash("sha256").update(value).digest("hex")

const active = (now: DateTime.Utc) => and(isNull(devices.revokedAt), gt(devices.expiresAt, now))

const toDevice = (row: typeof devices.$inferSelect, now: DateTime.Utc) =>
  new Device({
    id: row.id as DeviceId,
    userId: row.userId as UserId,
    name: row.name,
    scopes: row.scopes,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    revokedAt: row.revokedAt,
    expiresAt: row.expiresAt,
    inactive: row.revokedAt !== null || !DateTime.isGreaterThan(row.expiresAt, now)
  })

/**
 * A live device token, as the API knows its caller.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface LiveDevice {
  readonly userId: UserId
  readonly id: DeviceId
  readonly name: string
  readonly scopes: ReadonlyArray<Scope>
}

/**
 * Device tokens: the extension, agents and phones calling for a user.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Devices extends Context.Service<Devices, {
  /** A new device with `scopes`, and its token (`tide_…`), shown this once. */
  readonly create: (userId: UserId, input: {
    readonly name: string
    readonly scopes: ReadonlyArray<Scope>
  }, client: Client) => Effect.Effect<NewDevice, Conflict>
  /** A one-time code for a new device with `scopes`, valid for 10 minutes. */
  readonly pairing: (userId: UserId, input: {
    readonly name: string
    readonly scopes: ReadonlyArray<Scope>
  }) => Effect.Effect<Pairing>
  /**
   * Redeems a code: makes its device and returns the token once. A code unknown, used or run out is `NotFound` alike,
   * so a guess learns nothing.
   */
  readonly pair: (code: PairingCode, client: Client) => Effect.Effect<NewDevice, NotFound | Conflict>
  /** The user's devices, newest first: revoked and expired ones too, for 30 days. */
  readonly list: (userId: UserId) => Effect.Effect<ReadonlyArray<Device>>
  readonly rename: (userId: UserId, id: DeviceId, name: string, client: Client) => Effect.Effect<Device, NotFound>
  /** Revokes one of the user's live devices: its token stops working at once. */
  readonly revoke: (userId: UserId, id: DeviceId, client: Client) => Effect.Effect<void, NotFound>
  /** The live device behind `token`; marks it used and renews it for 30 days, at most once a minute. */
  readonly live: (token: string) => Effect.Effect<Option.Option<LiveDevice>>
}>()("@envoyos/tide-server/Devices") {
  static readonly layer = Layer.effect(
    Devices,
    Effect.gen(function*() {
      const db = yield* Database
      const audit = yield* AuditLog
      const events = yield* LiveEvents
      const owned = (userId: UserId, id: DeviceId) =>
        and(eq(devices.userId, userId as `user_${string}`), eq(devices.id, id as `device_${string}`))

      // A new device and its token, with the user's row locked so two at once can't pass the limit together;
      // `undefined` at the limit.
      const insert = Effect.fnUntraced(function*(
        tx: Transaction,
        userId: UserId,
        input: {
          readonly name: string
          readonly scopes: ReadonlyArray<Scope>
        },
        client: Client,
        paired: boolean
      ) {
        const token = `${paired ? "tide_extension_" : "tide_"}${randomBytes(32).toString("base64url")}`
        yield* tx.select({ id: users.id }).from(users).where(eq(users.id, userId as `user_${string}`)).for("update")
        const now = yield* DateTime.now
        const [live] = yield* tx.select({ n: count() }).from(devices).where(
          and(eq(devices.userId, userId as `user_${string}`), active(now))
        )
        if ((live?.n ?? 0) >= DEVICE_LIMIT) return undefined
        const [row] = yield* tx.insert(devices).values({
          userId: userId as `user_${string}`,
          id: typeid("device").toString() as `device_${string}`,
          name: input.name,
          scopes: [...input.scopes],
          tokenDigest: digest(token),
          expiresAt: DateTime.addDuration(now, TOKEN_LIFETIME),
          createdAt: now
        }).returning()

        yield* audit.record(tx, {
          userId,
          kind: "deviceCreated",
          summary: `${paired ? "Paired the device" : "Created the device"} ${input.name} (${input.scopes.join(", ")})`,
          client
        })
        return new NewDevice({ device: toDevice(row!, now), token })
      })

      const create = Effect.fn("Devices.create")(function*(userId: UserId, input: {
        readonly name: string
        readonly scopes: ReadonlyArray<Scope>
      }, client: Client) {
        const made = yield* db.transaction((tx) => insert(tx, userId, input, client, false)).pipe(
          Effect.orDie
        )
        if (made === undefined) return yield* new Conflict({ reason: "deviceLimit" })
        return made
      })

      const pairing = Effect.fn("Devices.pairing")(function*(userId: UserId, input: {
        readonly name: string
        readonly scopes: ReadonlyArray<Scope>
      }) {
        const now = yield* DateTime.now
        const code = pairingCodeFrom(randomBytes(5))
        const expiresAt = DateTime.add(now, { minutes: PAIRING_MINUTES })
        // Codes run out in minutes, so each new one clears the user's old ones and their rows can't pile up.
        yield* db.delete(devicePairings).where(and(
          eq(devicePairings.userId, userId as `user_${string}`),
          lte(devicePairings.expiresAt, now)
        )).pipe(Effect.orDie)
        yield* db.insert(devicePairings).values({
          userId: userId as `user_${string}`,
          id: typeid("pairing").toString() as `pairing_${string}`,
          codeHash: digest(code),
          name: input.name,
          scopes: [...input.scopes],
          expiresAt,
          createdAt: now
        }).pipe(Effect.orDie)
        return new Pairing({ code, expiresAt })
      })

      const pair = Effect.fn("Devices.pair")(function*(code: PairingCode, client: Client) {
        const now = yield* DateTime.now
        const made = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          // Hold the code until we know a slot is available. A refusal must leave it usable.
          const [claimed] = yield* tx.select().from(devicePairings).where(and(
            eq(devicePairings.codeHash, digest(code)),
            isNull(devicePairings.usedAt),
            gt(devicePairings.expiresAt, now)
          )).for("update")
          if (claimed === undefined) return "unknown" as const
          const userId = claimed.userId as UserId
          const device = yield* insert(tx, userId, claimed, client, true)
          if (device === undefined) return "limit" as const
          yield* tx.update(devicePairings).set({ usedAt: now, deviceId: device.device.id as `device_${string}` }).where(
            and(eq(devicePairings.userId, claimed.userId), eq(devicePairings.id, claimed.id))
          )
          return device
        })).pipe(Effect.orDie)
        if (made === "unknown") return yield* new NotFound({ resource: "pairing", id: code })
        if (made === "limit") return yield* new Conflict({ reason: "deviceLimit" })
        yield* events.publish(made.device.userId, LiveEvent.cases.DevicePaired.make({}))
        return made
      })

      const list = Effect.fn("Devices.list")(function*(userId: UserId) {
        const now = yield* DateTime.now
        const since = DateTime.subtractDuration(now, LISTED_AFTER_INACTIVE)
        const rows = yield* db.select().from(devices).where(and(
          eq(devices.userId, userId as `user_${string}`),
          or(isNull(devices.revokedAt), gt(devices.revokedAt, since)),
          gt(devices.expiresAt, since)
        )).orderBy(desc(devices.id))

        return rows.map((row) => toDevice(row, now))
      }, Effect.orDie)

      const rename = Effect.fn("Devices.rename")(function*(userId: UserId, id: DeviceId, name: string, client: Client) {
        const row = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const [before] = yield* tx.select({ name: devices.name }).from(devices).where(owned(userId, id))
          if (before === undefined) return undefined
          const [row] = yield* tx.update(devices).set({ name }).where(owned(userId, id)).returning()
          yield* audit.record(tx, {
            userId,
            kind: "deviceRenamed",
            summary: `Renamed the device ${before.name} to ${name}`,
            client
          })
          return row
        })).pipe(Effect.orDie)
        if (row === undefined) return yield* new NotFound({ resource: "device", id })
        return toDevice(row, yield* DateTime.now)
      })

      const revoke = Effect.fn("Devices.revoke")(function*(userId: UserId, id: DeviceId, client: Client) {
        const now = yield* DateTime.now
        const revoked = yield* db.transaction(Effect.fnUntraced(function*(tx) {
          const revoked = yield* tx.update(devices).set({ revokedAt: now, tokenDigest: null })
            .where(and(owned(userId, id), isNull(devices.revokedAt))).returning({ name: devices.name })
          for (const device of revoked) {
            yield* audit.record(tx, {
              userId,
              kind: "deviceRevoked",
              summary: `Revoked the device ${device.name}`,
              client
            })
          }
          return revoked.length
        })).pipe(Effect.orDie)
        if (revoked === 0) return yield* new NotFound({ resource: "device", id })
      })

      const live = Effect.fn("Devices.live")(function*(token: string) {
        const now = yield* DateTime.now
        const [row] = yield* db.select().from(devices)
          .where(and(eq(devices.tokenDigest, digest(token)), active(now)))

        if (!row) return Option.none<LiveDevice>()

        const scopes = row.scopes.filter((scope) => scope !== "admin")
        if (scopes.length === 0) return Option.none<LiveDevice>()

        // At most one write a minute per device: every request reads it. Each write renews the token, so a device in
        // use never needs a new one.
        if (row.lastUsedAt === null || DateTime.isLessThan(row.lastUsedAt, DateTime.subtract(now, { minutes: 1 }))) {
          yield* db.update(devices).set({ lastUsedAt: now, expiresAt: DateTime.addDuration(now, TOKEN_LIFETIME) })
            .where(owned(row.userId as UserId, row.id as DeviceId))
        }

        return Option.some({ userId: row.userId as UserId, id: row.id as DeviceId, name: row.name, scopes })
      }, Effect.orDie)

      return Devices.of({ create, pairing, pair, list, rename, revoke, live })
    })
  )
}
