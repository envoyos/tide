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

/**
 * A list read page by page, for `usePaged`. Queries that hold the same values share their atoms.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface PagedList<Query, A, E> {
  /** One page: the first, or the one `token` names. */
  readonly page: (query: Query, token?: string) => Atom.Atom<AsyncResult.AsyncResult<Page<A>, E>>
  /** The pages `tokens` name, read together: one result each, in order. The first page's token is empty. */
  readonly pages: (
    query: Query,
    tokens: ReadonlyArray<string>
  ) => Atom.Atom<ReadonlyArray<AsyncResult.AsyncResult<Page<A>, E>>>
}

/**
 * Builds a paged list from `read`, which reads the page of `query` that the token's query field asks for. The first
 * page asks with none.
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const pagedList = <Query, A, E>(
  read: (
    query: Query,
    token: { readonly pageToken?: string }
  ) => Atom.Atom<AsyncResult.AsyncResult<Page<A>, E>>
): PagedList<Query, A, E> => {
  const pageFamily = Atom.family(({ query, token }: { readonly query: Query; readonly token: string }) =>
    read(query, token === "" ? {} : { pageToken: token })
  )
  const page = (query: Query, token = "") => pageFamily({ query, token })

  const pagesFamily = Atom.family(
    ({ query, tokens }: { readonly query: Query; readonly tokens: ReadonlyArray<string> }) =>
      Atom.make((get) => tokens.map((token) => get(page(query, token))))
  )

  return { page, pages: (query, tokens) => pagesFamily({ query, tokens }) }
}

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
