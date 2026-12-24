/**
 * Settings' queries and mutations: devices and pairing, the security log, Telegram, the agent's MCP config, capture
 * health and rebuilds, storage, accounts and model spend. Row writes are factories that make a fresh atom on each call.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountChanges } from "@envoyos/tide-domain/accounts/Account"
import type { AccountId, DeviceId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../../../lib/api/client.ts"
import {
  accountsReactivityKey,
  devicesReactivityKey,
  liveReactivityKey,
  modelsReactivityKey,
  securityReactivityKey,
  storageReactivityKey,
  telegramReactivityKey
} from "../../../lib/api/reactivity.ts"

/**
 * The user's device tokens, revoked ones included. Read again when devices change or the live stream says so.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const devicesAtom = TideApiClient.query("devices", "list", {
  reactivityKeys: [devicesReactivityKey, liveReactivityKey]
})

/**
 * Makes a device token for the API. Its reply carries the token, which no later read returns.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const createDeviceAtom = TideApiClient.mutation("devices", "create")

/**
 * A one-time code the extension pairs with; the device appears once the extension uses it.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const pairingAtom = TideApiClient.mutation("devices", "pairing")

// The row writes below are fresh atoms, one per write (`useIsolatedWrite`). `TideApiClient.mutation` returns one
// shared atom per endpoint, so two rows writing at once would interrupt the first and both get the second's result.

const DEVICE_KEYS = [devicesReactivityKey, securityReactivityKey]

/**
 * Renames a device; a fresh atom for each rename.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const renameDeviceAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*({ id, name }: { readonly id: DeviceId; readonly name: string }) {
      const client = yield* TideApiClient

      return yield* client.devices.rename({ params: { id }, payload: { name } })
    }),
    { reactivityKeys: DEVICE_KEYS }
  )

/**
 * Revokes a device's token; a fresh atom for each revoke.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const revokeDeviceAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(id: DeviceId) {
      const client = yield* TideApiClient

      return yield* client.devices.revoke({ params: { id } })
    }),
    { reactivityKeys: DEVICE_KEYS }
  )

/**
 * A page of the security log, newest first, 20 entries at a time. Keyed by page token: the empty string reads the first
 * page, and a page's `nextPageToken` reads the one after it.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const securityLogAtom = Atom.family((pageToken: string) =>
  TideApiClient.query("security", "events", {
    query: pageToken === "" ? { pageSize: 20 } : { pageSize: 20, pageToken },
    reactivityKeys: [securityReactivityKey, liveReactivityKey]
  })
)

/**
 * The linked Telegram chat, or null when none is linked.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const telegramLinkAtom = TideApiClient.query("telegram", "link", {
  reactivityKeys: [telegramReactivityKey, liveReactivityKey]
})

/**
 * Queues a test message to the linked Telegram chat.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const telegramTestAtom = TideApiClient.mutation("telegram", "test")

/**
 * The workspace MCP server's address, the client config to paste and the scopes an agent may ask for.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const mcpConfigAtom = TideApiClient.query("mcp", "config", {})

/**
 * Capture health over the last 7 days: each account's latest capture, the operations that fail, what X changed and the
 * batches that couldn't be used.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const captureHealthAtom = TideApiClient.query("captures", "health", {
  reactivityKeys: [accountsReactivityKey, liveReactivityKey]
})

/**
 * The user's rebuilds and restores of stored captures, newest first.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const rebuildsAtom = TideApiClient.query("captures", "rebuilds", { reactivityKeys: [liveReactivityKey] })

/**
 * Starts a rebuild from stored captures, or its dry run first. Fails with a `Conflict` while another run is going.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const startRebuildAtom = TideApiClient.mutation("captures", "rebuild")

/**
 * Starts a restore of stored captures after a reset. Fails with a `Conflict` while another run is going.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const startRestoreAtom = TideApiClient.mutation("captures", "restore")

/**
 * The user's image storage: bytes used against the limit, split into draft images and copies of their own posts'
 * images.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const storageAtom = TideApiClient.query("me", "storage", {
  reactivityKeys: [storageReactivityKey, liveReactivityKey]
})

/**
 * The archived accounts, newest change last.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const archivedAccountsAtom = TideApiClient.query("accounts", "list", {
  query: { archived: "true" },
  reactivityKeys: [accountsReactivityKey, liveReactivityKey]
})

/**
 * Changes an account's role or colour; a fresh atom for each change.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const updateAccountAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*({ id, changes }: { readonly id: AccountId; readonly changes: AccountChanges }) {
      const client = yield* TideApiClient

      return yield* client.accounts.update({ params: { id }, payload: changes })
    }),
    { reactivityKeys: [accountsReactivityKey] }
  )

/**
 * Archives an account; a fresh atom for each archive.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const archiveAccountAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(id: AccountId) {
      const client = yield* TideApiClient

      return yield* client.accounts.archive({ params: { id } })
    }),
    { reactivityKeys: [accountsReactivityKey] }
  )

/**
 * Restores an archived account; a fresh atom for each restore.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const restoreAccountAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(id: AccountId) {
      const client = yield* TideApiClient

      return yield* client.accounts.restore({ params: { id } })
    }),
    { reactivityKeys: [accountsReactivityKey] }
  )

/**
 * Renames the signed-in user. Callers pass the session reactivity key so the new name shows everywhere.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const renameMeAtom = TideApiClient.mutation("me", "rename")

/**
 * The models' spend by UTC day, job and model, the last 30 days.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const modelsSpendAtom = TideApiClient.query("models", "spend", {
  query: {},
  reactivityKeys: [modelsReactivityKey, liveReactivityKey]
})
