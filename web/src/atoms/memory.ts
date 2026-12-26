/**
 * Memory, as Home, People, Library and Settings read and change it. Every change reads memory again everywhere.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountId, MemoryId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import type {
  MemoryChanges,
  MemoryField,
  MemoryInput,
  MemoryKind,
  MemoryScope,
  MemoryStatus
} from "@envoyos/tide-domain/memory/Memory"
import * as Effect from "effect/Effect"
import * as Atom from "effect/reactivity/Atom"

import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey, memoryReactivityKey } from "../lib/api/reactivity.ts"
import { pagedList } from "../lib/paging.ts"

/**
 * What a memory list filters by; active and proposed entries without `status`.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface MemoryFilters {
  readonly scope?: MemoryScope
  readonly account?: AccountId
  readonly person?: XUserId
  readonly post?: XPostId
  readonly kind?: MemoryKind
  readonly status?: ReadonlyArray<MemoryStatus>
  readonly field?: MemoryField
}

const KEYS = [memoryReactivityKey, liveReactivityKey]

/**
 * Selects the atom of memory entries matching `filters`, newest change first, the first 100. Equal filters share one
 * atom.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const memoryListAtom = (filters: MemoryFilters) =>
  TideApiClient.query("memory", "list", { query: { ...filters, pageSize: 100 }, reactivityKeys: KEYS })

/**
 * Memory entries matching the filters, page by page, newest change first.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const memoryListPages = pagedList((filters: MemoryFilters, token) =>
  TideApiClient.query("memory", "list", { query: { ...filters, pageSize: 50, ...token }, reactivityKeys: KEYS })
)

const historyFamily = Atom.family((account: AccountId | "all") =>
  TideApiClient.query("memory", "history", {
    query: account === "all" ? { pageSize: 50 } : { account, pageSize: 50 },
    reactivityKeys: KEYS
  })
)

/**
 * Selects the atom of every change to memory, newest first, the first 50; with an account, only its entries'.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const memoryHistoryAtom = (account: AccountId | undefined) => historyFamily(account ?? "all")

/**
 * Memory's history page by page, newest first; with an account, only its entries'.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const memoryHistoryPages = pagedList((query: { readonly account?: AccountId }, token) =>
  TideApiClient.query("memory", "history", { query: { ...query, pageSize: 30, ...token }, reactivityKeys: KEYS })
)

/**
 * A change to memory, as the owner makes it.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type MemoryMove =
  | { readonly _tag: "Write"; readonly input: MemoryInput }
  | { readonly _tag: "Update"; readonly id: MemoryId; readonly changes: MemoryChanges }
  /** Makes a proposal active, or carries out a proposal to retire an entry. */
  | { readonly _tag: "Accept"; readonly id: MemoryId }
  | { readonly _tag: "Reject"; readonly id: MemoryId; readonly why?: string }
  | { readonly _tag: "Retire"; readonly id: MemoryId }
  | { readonly _tag: "Restore"; readonly id: MemoryId }

/**
 * Builds a fresh atom that makes a memory move and reads memory again everywhere; it succeeds with the entry as it now
 * stands. Run each move in its own atom (`useIsolatedWrite`): moves to one shared atom interrupt each other.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const memoryMoveAtom = () =>
  TideApiClient.runtime.fn(
    Effect.fnUntraced(function*(move: MemoryMove) {
      const client = yield* TideApiClient

      switch (move._tag) {
        case "Write":
          return yield* client.memory.create({ payload: move.input })
        case "Update":
          return yield* client.memory.update({ params: { id: move.id }, payload: move.changes })
        case "Accept":
          return yield* client.memory.accept({ params: { id: move.id } })
        case "Reject":
          return yield* client.memory.reject({
            params: { id: move.id },
            payload: move.why === undefined ? {} : { why: move.why }
          })
        case "Retire":
          return yield* client.memory.retire({ params: { id: move.id }, payload: {} })
        case "Restore":
          return yield* client.memory.restore({ params: { id: move.id } })
      }
    }),
    { reactivityKeys: [memoryReactivityKey] }
  )
