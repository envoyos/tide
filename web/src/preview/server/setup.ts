/**
 * The mock API's groups for the person's setup: their name and storage, accounts, settings, sessions, devices and
 * pairing, the overlay, security log, Telegram, the agent's MCP config, uploads from the extension and links to stored
 * images.
 * @stability unstable
 * @since 0.0.1
 */
import { AccountOverview } from "@envoyos/tide-domain/accounts/Account"
import { progressOf } from "@envoyos/tide-domain/accounts/GoalProgress"
import { TideApi } from "@envoyos/tide-domain/Api"
import { McpConfig } from "@envoyos/tide-domain/api/McpApi"
import { IngestReceipt } from "@envoyos/tide-domain/capture/Capture"
import { DeviceAccount, DeviceIdentity, NewDevice } from "@envoyos/tide-domain/devices/Device"
import { Pairing, PAIRING_MINUTES, pairingCodeFrom } from "@envoyos/tide-domain/devices/Pairing"
import { Conflict, NotFound } from "@envoyos/tide-domain/Errors"
import type { CaptureId, DeviceId } from "@envoyos/tide-domain/Ids"
import { MediaLink } from "@envoyos/tide-domain/media/StoredMedia"
import { briefOf } from "@envoyos/tide-domain/memory/Memory"
import { OverlayAnswer } from "@envoyos/tide-domain/overlay/Overlay"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"
import * as Layer from "effect/Layer"

import { blobUrl, deleteBlob, putBlob, readBlob } from "../blobs.ts"
import { previewId } from "../world/ids.ts"
import { securityLogOf, storageOf } from "../world/security.ts"
import { nextNumber } from "../world/sequence.ts"
import {
  archiveAccount,
  createAccount,
  createDevice,
  deleteAccount,
  renameDevice,
  renameProfile,
  revokeDevice,
  setPhoto,
  setPreference,
  updateAccount,
  updateSettings
} from "../world/setup.ts"
import { PHOTO_BLOB } from "../world/World.ts"
import { pageOf, requireAccount } from "./lookups.ts"
import { Preview } from "./Preview.ts"

const HOUR = 3_600_000

// The server's default `TIDE_LIMIT_ACCOUNTS_PER_USER`.
const ACCOUNT_LIMIT = 10

const MeHandlers = HttpApiBuilder.group(
  TideApi,
  "me",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handleAll({
      preferences: () => Effect.sync(() => preview.world.preferences ?? {}),
      setPreference: ({ payload }) => Effect.sync(() => {
        preview.act(setPreference(payload.key, JSON.stringify(payload.value)))
      }),
      photo: () =>
        Effect.gen(function*() {
          if (preview.world.photo !== true) return { image: null }

          const blob = yield* Effect.promise(() => readBlob(PHOTO_BLOB))
          return { image: blob === undefined ? null : new Uint8Array(yield* Effect.promise(() => blob.arrayBuffer())) }
        }),
      setPhoto: ({ payload: { image } }) =>
        Effect.gen(function*() {
          yield* Effect.promise(() =>
            image === null
              ? deleteBlob(PHOTO_BLOB)
              : putBlob(PHOTO_BLOB, new Blob([image.slice()], { type: "image/jpeg" }))
          )

          preview.act(setPhoto(image !== null))
        }),
      storage: () => Effect.sync(() => storageOf(preview.world, preview.settings.storageFull)),
      rename: ({ payload }) =>
        Effect.sync(() => {
          preview.act(renameProfile(payload.name))

          return preview.world.user
        })
    })
  })
)

const AccountsHandlers = HttpApiBuilder.group(
  TideApi,
  "accounts",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    const accounts = () => preview.world.accounts
    // As the server's default limit: archived accounts don't count.
    const isFull = () => accounts().filter((record) => record.account.archivedAt === null).length >= ACCOUNT_LIMIT

    return handlers.handleAll({
      list: ({ query }) =>
        Effect.sync(() =>
          accounts()
            .map((record) => record.account)
            .filter((account) => (account.archivedAt !== null) === (query.archived === "true"))
        ),
      overview: () =>
        Effect.sync(() =>
          accounts()
            .filter((record) => record.account.archivedAt === null)
            .map((record) =>
              new AccountOverview({
                account: record.account,
                followers: record.followers,
                followersWeekAgo: record.followersWeekAgo,
                lastCaptureAt: record.lastCaptureAt === null ? null : DateTime.makeUnsafe(record.lastCaptureAt),
                analyticsAt: record.analyticsAt === null ? null : DateTime.makeUnsafe(record.analyticsAt)
              })
            )
        ),
      get: ({ params }) => Effect.map(requireAccount(preview.world, params.id), (record) => record.account),
      // The brief's goal, started from the followers a week ago: the preview keeps no longer history.
      goal: ({ params }) =>
        Effect.map(requireAccount(preview.world, params.id), (record) => {
          const { goal } = briefOf(
            preview.world.memory.map(({ entry }) => entry).filter((entry) =>
              entry.status === "active" && entry.accountId === params.id
            )
          )
          if (goal === null) return null

          const startValue = record.followersWeekAgo
          return {
            goal: { ...goal, startValue },
            current: record.followers,
            ...progressOf(
              {
                followers: goal.followers,
                by: goal.by.epochMilliseconds,
                since: goal.since.epochMilliseconds,
                startValue
              },
              record.followers,
              Date.now()
            )
          }
        }),
      create: ({ payload }) =>
        Effect.gen(function*() {
          if (isFull()) return yield* new Conflict({ reason: "accountLimit" })
          if (accounts().some((record) => record.account.handle.toLowerCase() === payload.handle.toLowerCase())) {
            return yield* new Conflict({ reason: "accountExists" })
          }

          preview.act(createAccount(JSON.stringify(payload)))

          return accounts().at(-1)!.account
        }),
      update: ({ params, payload }) =>
        Effect.gen(function*() {
          yield* requireAccount(preview.world, params.id)

          preview.act(updateAccount(params.id, JSON.stringify(payload)))

          return (yield* requireAccount(preview.world, params.id)).account
        }),
      archive: ({ params }) =>
        Effect.gen(function*() {
          yield* requireAccount(preview.world, params.id)

          preview.act(archiveAccount(params.id, true, Date.now()))

          return (yield* requireAccount(preview.world, params.id)).account
        }),
      restore: ({ params }) =>
        Effect.gen(function*() {
          yield* requireAccount(preview.world, params.id)
          if (isFull()) return yield* new Conflict({ reason: "accountLimit" })

          preview.act(archiveAccount(params.id, false, Date.now()))

          return (yield* requireAccount(preview.world, params.id)).account
        }),
      delete: ({ params }) =>
        Effect.gen(function*() {
          yield* requireAccount(preview.world, params.id)

          preview.act(deleteAccount(params.id))
        })
    })
  })
)

const SettingsHandlers = HttpApiBuilder.group(
  TideApi,
  "settings",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handleAll({
      get: () => Effect.sync(() => preview.world.settings),
      update: ({ payload }) =>
        Effect.gen(function*() {
          const notifications = payload.notifications
          preview.act(updateSettings(JSON.stringify({
            ...payload,
            ...(notifications === undefined ? {} : {
              notifications: { ...notifications, pausedUntil: notifications.pausedUntil?.epochMilliseconds ?? null }
            })
          })))

          return preview.world.settings
        })
    })
  })
)

const DevicesHandlers = HttpApiBuilder.group(
  TideApi,
  "devices",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    const find = (id: DeviceId) => {
      const device = preview.world.devices.find((each) => each.id === id && each.revokedAt === null)
      return device === undefined ? Effect.fail(new NotFound({ resource: "device", id })) : Effect.succeed(device)
    }

    return handlers.handleAll({
      list: () => Effect.sync(() => preview.world.devices.filter((device) => device.revokedAt === null)),
      me: () =>
        Effect.sync(() =>
          new DeviceIdentity({
            device: preview.world.devices[0]!,
            user: preview.world.user,
            accounts: preview.world.accounts.map((record) =>
              new DeviceAccount({
                id: record.account.id,
                handle: record.account.handle,
                xUserId: record.account.xUserId,
                verified: record.account.verifiedAt !== null
              })
            )
          })
        ),
      create: ({ payload }) =>
        Effect.gen(function*() {
          const world = preview.world
          if (world.devices.filter((device) => device.revokedAt === null).length >= 10) {
            return yield* new Conflict({ reason: "deviceLimit" })
          }

          preview.act(createDevice(JSON.stringify({ name: payload.name, scopes: payload.scopes }), Date.now()))

          const device = world.devices.at(-1)!
          return new NewDevice({ device, token: `tide_preview_${device.id}` })
        }),
      // A made-up code on the tab's clock, so its countdown runs from now; no extension ever uses it in preview.
      pairing: () =>
        Effect.sync(() =>
          new Pairing({
            code: pairingCodeFrom(crypto.getRandomValues(new Uint8Array(5))),
            expiresAt: DateTime.makeUnsafe(Date.now() + PAIRING_MINUTES * 60_000)
          })
        ),
      rename: ({ params, payload }) =>
        Effect.flatMap(find(params.id), (device) => {
          preview.act(renameDevice(device.id, payload.name))

          return find(device.id)
        }),
      revoke: ({ params }) =>
        Effect.map(find(params.id), (device) => {
          preview.act(revokeDevice(device.id, Date.now()))
        })
    })
  })
)

// The extension's endpoints, which the web never calls: a code is never redeemed, and the overlay sees nothing.
const PairingHandlers = HttpApiBuilder.group(
  TideApi,
  "pairing",
  (handlers) =>
    handlers.handle("pair", ({ payload }) => Effect.fail(new NotFound({ resource: "pairing", id: payload.code })))
)

const OverlayHandlers = HttpApiBuilder.group(
  TideApi,
  "overlay",
  (handlers) =>
    handlers.handle("read", () => Effect.succeed(new OverlayAnswer({ accounts: [], posts: [], people: [] })))
)

const SecurityHandlers = HttpApiBuilder.group(
  TideApi,
  "security",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handle(
      "events",
      ({ query }) => Effect.sync(() => pageOf(securityLogOf(preview.world.cast, preview.world.now), query))
    )
  })
)

const TelegramHandlers = HttpApiBuilder.group(
  TideApi,
  "telegram",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handleAll({
      link: () => Effect.sync(() => preview.world.telegram),
      test: () =>
        preview.world.telegram === null ?
          Effect.fail(new Conflict({ reason: "telegramNotLinked" })) :
          Effect.void
    })
  })
)

const McpHandlers = HttpApiBuilder.group(
  TideApi,
  "mcp",
  (handlers) =>
    handlers.handle("config", () =>
      Effect.sync(() => {
        const url = "https://mcp.example.com/mcp"

        return new McpConfig({
          url,
          config: {
            mcpServers: { workspace: { type: "http", url } }
          },
          scopes: { agent: ["read", "write"], readOnly: ["read"] }
        })
      }))
)

const IngestHandlers = HttpApiBuilder.group(
  TideApi,
  "ingest",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handle("upload", () =>
      Effect.sync(() =>
        new IngestReceipt({
          captureId: previewId("capture", nextNumber(preview.world)) as CaptureId,
          kept: 12,
          dropped: 1,
          refused: 0,
          duplicate: false
        })
      ))
  })
)

const MediaHandlers = HttpApiBuilder.group(
  TideApi,
  "media",
  Effect.fn(function*(handlers) {
    const preview = yield* Preview

    return handlers.handle("link", ({ params }) =>
      Effect.gen(function*() {
        const url = preview.world.media.has(params.id) ? yield* Effect.promise(() => blobUrl(params.id)) : undefined
        if (url === undefined) return yield* new NotFound({ resource: "media", id: params.id })

        return new MediaLink({ url, expiresAt: DateTime.makeUnsafe(Date.now() + HOUR) })
      }))
  })
)

/**
 * The setup groups' handlers: profile, accounts, settings, devices, pairing, overlay, security log, Telegram, MCP
 * config, ingest and media links. Accounts stop at the server's default limit of 10, not counting archived ones.
 * @stability unstable
 * @category layers
 * @since 0.0.1
 */
export const SetupGroupsLive = Layer.mergeAll(
  MeHandlers,
  AccountsHandlers,
  SettingsHandlers,
  DevicesHandlers,
  PairingHandlers,
  OverlayHandlers,
  SecurityHandlers,
  TelegramHandlers,
  McpHandlers,
  IngestHandlers,
  MediaHandlers
)
