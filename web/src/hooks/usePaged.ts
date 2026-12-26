/**
 * Keyset paged lists, read from React.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { RegistryContext } from "@effect/atom-react/RegistryContext"
import * as Equal from "effect/Equal"
import { useCallback, useContext, useState } from "react"

import { type Loaded, loadedOf, type PagedList } from "../lib/paging.ts"

const FIRST: ReadonlyArray<string> = [""]

/**
 * A list paged by keyset: what loaded so far, the next page when asked for, and the failed page again.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Paged<A> extends Loaded<A> {
  readonly loadMore: () => void
  readonly retry: () => void
}

/**
 * Reads a list page by page: the first page of `query` at once, each next one on `loadMore`. A `query` with other values
 * starts again from its first page.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export function usePaged<Query, A, E>(list: PagedList<Query, A, E>, query: Query): Paged<A> {
  const registry = useContext(RegistryContext)

  const [kept, setKept] = useState({ query, tokens: FIRST })
  const read = Equal.equals(kept.query, query) ? kept : { query, tokens: FIRST }
  // Kept at once, so a query written in place on each render doesn't renew the callbacks each time.
  if (read !== kept) setKept(read)

  const loaded = loadedOf(useAtomValue(list.pages(read.query, read.tokens)), read.tokens)

  const { next, failedToken } = loaded
  const loadMore = useCallback(() => {
    if (next === null || read.tokens.includes(next)) return
    setKept({ query: read.query, tokens: [...read.tokens, next] })
  }, [next, read])

  const retry = useCallback(() => {
    if (failedToken !== null) registry.refresh(list.page(read.query, failedToken))
  }, [failedToken, list, read, registry])

  return { ...loaded, loadMore, retry }
}
