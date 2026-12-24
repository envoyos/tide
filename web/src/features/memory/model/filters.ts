/**
 * Settings, Memory's filters as the URL holds them: each read on its own, so an old link never shows an error page.
 * @stability unstable
 * @since 0.0.1
 */
import { AccountId } from "@envoyos/tide-domain/Ids"
import { MemoryKind, MemoryScope, MemoryStatus } from "@envoyos/tide-domain/memory/Memory"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"

/**
 * Schema for the filters: whose memory (scope, account), what kind, and which status (active and proposed without one).
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const MemorySearch = Schema.Struct({
  scope: Schema.optionalKey(MemoryScope),
  account: Schema.optionalKey(AccountId),
  kind: Schema.optionalKey(MemoryKind),
  status: Schema.optionalKey(MemoryStatus)
})

/**
 * Memory filters, decoded.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type MemorySearch = typeof MemorySearch.Type

type Filter = keyof MemorySearch

const FILTERS: ReadonlyArray<Filter> = ["scope", "account", "kind", "status"]

/**
 * Reads the filters in `search`, each decoded on its own. One that no longer decodes is dropped, so the rest still
 * apply.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const memorySearchOf = (search: Record<string, unknown>): MemorySearch =>
  Object.assign(
    {},
    ...FILTERS.map((filter) =>
      Option.getOrElse(Schema.decodeUnknownOption(MemorySearch)({ [filter]: search[filter] }), () => ({}))
    )
  )

/**
 * Sets `filter` to `value` in `search`. "all" (the default) leaves the filter out, and so does a value that doesn't
 * decode.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const withFilter = (search: MemorySearch, filter: Filter, value: string): MemorySearch => {
  const { [filter]: _, ...rest } = search

  return value === "all" ? rest : memorySearchOf({ ...rest, [filter]: value })
}
