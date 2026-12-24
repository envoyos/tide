/**
 * Growth's reads for the accounts in scope, gathered per account so the Overview's figures land together.
 * @stability unstable
 * @since 0.0.1
 */
import * as AsyncResult from "effect/reactivity/AsyncResult"

import { scopedAccountsAtom } from "../../../atoms/accounts.ts"
import { audienceAtom, growthAtom, resultPostsAtom } from "../../../atoms/results.ts"
import { retryable } from "../../../lib/retryable.ts"
import type { AccountReads } from "../model/growth.ts"

/**
 * Growth's data for the accounts shown that are verified (only those have posts and analytics of their own), each
 * account's three reads together; a failure of any fails it.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const scopedGrowthAtom = retryable((get): AsyncResult.AsyncResult<ReadonlyArray<AccountReads>, unknown> =>
  AsyncResult.flatMap(get(scopedAccountsAtom), (accounts) =>
    AsyncResult.all(
      accounts
        .filter((account) => account.verifiedAt !== null)
        .map((account) =>
          AsyncResult.all({
            accountId: AsyncResult.success(account.id),
            growth: get(growthAtom(account.id)),
            posts: get(resultPostsAtom(account.id)),
            audience: get(audienceAtom(account.id))
          })
        )
    ))
)
