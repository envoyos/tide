import type { AccountChanges } from "@envoyos/tide-domain/accounts/Account"
import type { AccountId, DeviceId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"
import {
  accountsReactivityKey,
  devicesReactivityKey,
  liveReactivityKey,
  modelsReactivityKey,
  storageReactivityKey,
  TideApiClient
} from "../../../lib/api/client.ts"

/** Devices: their list, made, renamed and revoked. */
export { devicesReactivityKey }

/** Passkeys, sessions and the security log, which every change to them writes. */
export const securityReactivityKey = "security"

/** The linked Telegram chat. */
export const telegramReactivityKey = "telegram"

export const devicesAtom = TideApiClient.query("devices", "list", {
  reactivityKeys: [devicesReactivityKey, liveReactivityKey]
})

export const createDeviceAtom = TideApiClient.mutation("devices", "create")

/** A one-time code the extension pairs with; the device appears once the extension uses it. */
export const pairingAtom = TideApiClient.mutation("devices", "pairing")

// The row writes below are fresh atoms, one per write (`useIsolatedWrite`). `TideApiClient.mutation` returns one
// shared atom per endpoint, so two rows writing at once would interrupt the first and both get the second's result.

const DEVICE_KEYS = [devicesReactivityKey, securityReactivityKey]

/** Renames a device; a fresh atom for each rename. */
export const renameDeviceAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*({ id, name }: { readonly id: DeviceId; readonly name: string }) {
      const client = yield* TideApiClient
      return yield* client.devices.rename({ params: { id }, payload: { name } })
    }),
    { reactivityKeys: DEVICE_KEYS }
  )

/** Revokes a device's token; a fresh atom for each revoke. */
export const revokeDeviceAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(id: DeviceId) {
      const client = yield* TideApiClient
      return yield* client.devices.revoke({ params: { id } })
    }),
    { reactivityKeys: DEVICE_KEYS }
  )

/** A page of the security log, newest first: the first page, or the one after a page's `nextPageToken`. */
export const securityLogAtom = Atom.family((pageToken: string) =>
  TideApiClient.query("security", "events", {
    query: pageToken === "" ? { pageSize: 20 } : { pageSize: 20, pageToken },
    reactivityKeys: [securityReactivityKey, liveReactivityKey]
  })
)

export const telegramLinkAtom = TideApiClient.query("telegram", "link", {
  reactivityKeys: [telegramReactivityKey, liveReactivityKey]
})

export const telegramTestAtom = TideApiClient.mutation("telegram", "test")

export const mcpConfigAtom = TideApiClient.query("mcp", "config", {})

export const captureHealthAtom = TideApiClient.query("captures", "health", {
  reactivityKeys: [accountsReactivityKey, liveReactivityKey]
})

/** The user's rebuilds and restores of stored captures, newest first. */
export const rebuildsAtom = TideApiClient.query("captures", "rebuilds", { reactivityKeys: [liveReactivityKey] })

/** Starts a rebuild from stored captures, or its dry run first. */
export const startRebuildAtom = TideApiClient.mutation("captures", "rebuild")

/** Starts a restore of stored captures after a reset. */
export const startRestoreAtom = TideApiClient.mutation("captures", "restore")

export const storageAtom = TideApiClient.query("me", "storage", {
  reactivityKeys: [storageReactivityKey, liveReactivityKey]
})

/** The archived accounts, newest change last. */
export const archivedAccountsAtom = TideApiClient.query("accounts", "list", {
  query: { archived: "true" },
  reactivityKeys: [accountsReactivityKey, liveReactivityKey]
})

/** Changes an account's role or colour; a fresh atom for each change. */
export const updateAccountAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*({ id, changes }: { readonly id: AccountId; readonly changes: AccountChanges }) {
      const client = yield* TideApiClient
      return yield* client.accounts.update({ params: { id }, payload: changes })
    }),
    { reactivityKeys: [accountsReactivityKey] }
  )

/** Archives an account; a fresh atom for each archive. */
export const archiveAccountAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(id: AccountId) {
      const client = yield* TideApiClient
      return yield* client.accounts.archive({ params: { id } })
    }),
    { reactivityKeys: [accountsReactivityKey] }
  )

/** Restores an archived account; a fresh atom for each restore. */
export const restoreAccountAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(id: AccountId) {
      const client = yield* TideApiClient
      return yield* client.accounts.restore({ params: { id } })
    }),
    { reactivityKeys: [accountsReactivityKey] }
  )

export const renameMeAtom = TideApiClient.mutation("me", "rename")

/** The models' spend by UTC day, job and model, the last 30 days. */
export const modelsSpendAtom = TideApiClient.query("models", "spend", {
  query: {},
  reactivityKeys: [modelsReactivityKey, liveReactivityKey]
})
