/**
 * Keyset paging for the long lists (activity, library, people): each page is its own query atom, keyed by the list's
 * query and the page's token, and a list reads the pages loaded so far together.
 * @stability unstable
 * @since 0.0.1
 */
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"

/**
 * A page of a list, as the API answers it.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Page<A> {
  readonly items: ReadonlyArray<A>
  readonly nextPageToken: string | null
}

// Neither shows up in a query's JSON or in a page token.
const QUERY_END = "\u0000"
const TOKEN_END = "\u0001"

/**
 * Builds the key of one page of a list: its query (as JSON) and the page's token, empty for the first.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const pageKey = (query: string, token: string): string => `${query}${QUERY_END}${token}`

/**
 * Splits a page key into its query and token; a key without a token is the first page's.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const pageOfKey = (key: string): { readonly query: string; readonly token: string } => {
  const at = key.indexOf(QUERY_END)
  return at === -1 ? { query: key, token: "" } : { query: key.slice(0, at), token: key.slice(at + 1) }
}

/**
 * Builds the key of the pages loaded so far: the query, then each page's token in order.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const pagesKey = (query: string, tokens: ReadonlyArray<string>): string =>
  `${query}${QUERY_END}${tokens.join(TOKEN_END)}`

/**
 * Builds the family that reads a list's pages together, from its page atoms: one result per token, in order.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const pagesFamily = <A, E>(page: (key: string) => Atom.Atom<AsyncResult.AsyncResult<Page<A>, E>>) =>
  Atom.family((key: string) => {
    const { query, token } = pageOfKey(key)
    const tokens = token.split(TOKEN_END)

    return Atom.make((get) => tokens.map((each) => get(page(pageKey(query, each)))))
  })

/**
 * Where a list stands: what has loaded, and whether more is loading, failed, waiting to be asked for, or done.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Loaded<A> {
  /** Every item of the pages that loaded, in order; `undefined` until the first page has. */
  readonly items: ReadonlyArray<A> | undefined
  /** The first page failed: nothing to show. */
  readonly failed: boolean
  readonly more: "loading" | "failed" | "idle" | "done"
  /** The next page's token, once the pages so far have loaded and there is one. */
  readonly next: string | null
  /** The token of the page that failed, to read it again. */
  readonly failedToken: string | null
}

/**
 * Folds the pages read so far into one list. Items stop at the first page still loading or failed, and a failed first
 * page leaves nothing to show.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const loadedOf = <A>(
  pages: ReadonlyArray<AsyncResult.AsyncResult<Page<A>, unknown>>,
  tokens: ReadonlyArray<string>
): Loaded<A> => {
  const items: Array<A> = []

  for (const [index, page] of pages.entries()) {
    if (AsyncResult.isSuccess(page)) {
      items.push(...page.value.items)
      continue
    }

    const failed = AsyncResult.isFailure(page)
    return {
      items: index === 0 ? undefined : items,
      failed: failed && index === 0,
      more: failed ? "failed" : "loading",
      next: null,
      failedToken: failed ? tokens[index] ?? "" : null
    }
  }

  const last = pages.at(-1)
  const next = last !== undefined && AsyncResult.isSuccess(last) ? last.value.nextPageToken : null

  return { items, failed: false, more: next === null ? "done" : "idle", next, failedToken: null }
}
