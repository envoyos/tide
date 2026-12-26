/**
 * Tells a dependency that is down from a bug, once a failure has become a defect.
 *
 * @since 0.1.0
 */
import { IssuerUnavailable } from "@envoyos/runtime/Installed"
import type { Unavailable } from "@envoyos/tide-domain/Errors"

import { fromQueryError } from "./db/DatabaseError.ts"
import { isStorageOutage, StorageError } from "./storage/StorageError.ts"

/**
 * The dependency whose outage caused `defect`, so running the same work later can succeed. `undefined` for a bug.
 *
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const outageOf = (defect: unknown): Unavailable["dependency"] | undefined => {
  if (fromQueryError(defect)?.isRetryable) return "database"
  if (defect instanceof IssuerUnavailable) return "platform"
  if (defect instanceof StorageError && isStorageOutage(defect)) return "storage"
  return undefined
}
