/**
 * What the app changes about the person's setup, kept across reloads: settings, accounts added, edited, archived,
 * restored and deleted, and devices added, renamed and revoked.
 * @stability unstable
 * @since 0.0.1
 */
import { Account, type AccountChanges, type AccountInput } from "@envoyos/tide-domain/accounts/Account"
import { Device } from "@envoyos/tide-domain/devices/Device"
import type { AccountId, DeviceId } from "@envoyos/tide-domain/Ids"
import { Settings } from "@envoyos/tide-domain/settings/Settings"
import { Preferences } from "@envoyos/tide-domain/users/Preferences"
import { User } from "@envoyos/tide-domain/users/User"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"

import { actionTime, defineAction } from "../store.ts"
import { freshAccount } from "./cast.ts"
import { previewId } from "./ids.ts"
import { nextNumber } from "./sequence.ts"
import { accountRecordOf, type World } from "./World.ts"

// The server tells the app nothing of these changes: the app reads them again itself.
const QUIET = { quiet: true }

/**
 * The person's name changed to `name`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const renameProfile = defineAction("renameProfile", (world, name) => {
  world.user = new User({ ...world.user, name: String(name) })
})

/**
 * One preference set: `key` to its JSON-encoded value. The preferences are checked against their schema, which throws
 * on a value it rejects.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const setPreference = defineAction("setPreference", (world, key, encoded) => {
  const value = Schema.decodeSync(Schema.fromJsonString(Schema.Json))(String(encoded))

  world.preferences = Schema.decodeUnknownSync(Preferences)({ ...world.preferences, [String(key)]: value })
})

/**
 * The person set a photo (`held`, its bytes in the blob store), or removed theirs.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const setPhoto = defineAction("setPhoto", (world, held) => {
  world.photo = held === true
})

/**
 * Settings changed (`changes` as JSON; `pausedUntil` in epoch milliseconds).
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const updateSettings = defineAction("updateSettings", (world, json) => {
  const changes = JSON.parse(String(json)) as Partial<
    Pick<Settings, "timeZone" | "quietHours" | "agent" | "models"> & {
      notifications: Omit<Settings["notifications"], "pausedUntil"> & { pausedUntil: number | null }
    }
  >

  const notifications = changes.notifications === undefined ? world.settings.notifications : {
    ...changes.notifications,
    pausedUntil: changes.notifications.pausedUntil === null
      ? null
      : DateTime.makeUnsafe(changes.notifications.pausedUntil)
  }

  world.settings = new Settings({ ...world.settings, ...changes, notifications })
})

/**
 * A new account, from what the person typed (`input` as JSON): nothing captured yet.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const createAccount = defineAction("createAccount", (world, json) => {
  const input = JSON.parse(String(json)) as AccountInput
  const n = Math.max(0, ...world.accounts.map((record) => record.cast.n)) + 1

  // A deleted account's id is never given again, as the server's never are.
  const id = previewId("account", nextNumber(world)) as AccountId

  world.accounts.push(accountRecordOf(world.cast, { ...freshAccount(n), id, ...input }, world.now))
})

const changeAccount = (world: World, id: unknown, change: (account: Account) => Partial<Account>) => {
  const record = world.accounts.find((each) => each.account.id === id)

  if (record !== undefined) record.account = new Account({ ...record.account, ...change(record.account) })
}

/**
 * An account's profile changed (`changes` as JSON).
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const updateAccount = defineAction("updateAccount", (world, id, json) => {
  const changes = JSON.parse(String(json)) as AccountChanges
  changeAccount(world, id, () => changes)
})

/**
 * An account archived (`archived` true) at `at`, or restored.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const archiveAccount = defineAction("archiveAccount", (world, id, archived, at) => {
  changeAccount(world, id, () => ({ archivedAt: archived === true ? DateTime.makeUnsafe(actionTime(at)) : null }))
})

/**
 * An account deleted, with its suggestions.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const deleteAccount = defineAction("deleteAccount", (world, id) => {
  world.accounts = world.accounts.filter((record) => record.account.id !== id)
  world.suggestions = world.suggestions.filter((record) => record.suggestion.accountId !== (id as AccountId))
})

/**
 * A device added from Settings (`input` as JSON: its name and scopes), at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const createDevice = defineAction("createDevice", (world, json, at) => {
  const input = JSON.parse(String(json)) as Pick<Device, "name" | "scopes">

  world.devices = [
    ...world.devices,
    new Device({
      id: previewId("device", nextNumber(world)) as DeviceId,
      userId: world.user.id,
      name: input.name,
      scopes: input.scopes,
      createdAt: DateTime.makeUnsafe(actionTime(at)),
      lastUsedAt: null,
      revokedAt: null
    })
  ]
}, QUIET)

const changeDevice = (world: World, id: unknown, change: (device: Device) => Partial<Device>) => {
  world.devices = world.devices.map((device) =>
    device.id === id ? new Device({ ...device, ...change(device) }) : device
  )
}

/**
 * A device renamed.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const renameDevice = defineAction(
  "renameDevice",
  (world, id, name) => changeDevice(world, id, () => ({ name: String(name) as Device["name"] })),
  QUIET
)

/**
 * A device revoked at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const revokeDevice = defineAction(
  "revokeDevice",
  (world, id, at) => changeDevice(world, id, () => ({ revokedAt: DateTime.makeUnsafe(actionTime(at)) })),
  QUIET
)
