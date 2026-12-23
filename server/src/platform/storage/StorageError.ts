import { IssuerUnavailable } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { StorageFailure } from "@envoyos/sdk/Storage"
import { Conflict, Unavailable } from "@envoyos/tide-domain/Errors"
import { Effect, Schema } from "effect"

import { fromQueryError } from "../db/DatabaseError.ts"

/**
 * A request to the store failed: unreachable, refused, or an answer other than the one expected.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class StorageError extends Schema.TaggedError<StorageError>("@envoyos/tide-server/ObjectStorage/StorageError")(
  "StorageError",
  { operation: Schema.String, cause: Schema.Defect() }
) {}

/**
 * Whether the store failed because it, the issuer or Tide's database can't be reached now, or because the owner's
 * storage grant is withdrawn: retrying later can succeed. Every other failure is a bug or a refusal nobody retries.
 *
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const isStorageOutage = (error: StorageError): boolean =>
  error.cause instanceof StorageFailure
    ? error.cause.reason === "Unavailable"
    : error.cause instanceof IssuerUnavailable || error.cause instanceof AccessDenied ||
      fromQueryError(error.cause)?.isRetryable === true

/**
 * Surface a full quota to the uploader as `Conflict` and an outage as a retryable `Unavailable`, and keep every other
 * storage failure a defect.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const uploadFailure = (error: StorageError): Effect.Effect<never, Conflict | Unavailable> =>
  error.operation === "quota"
    ? Effect.fail(new Conflict({ reason: "storageFull" }))
    : isStorageOutage(error)
    ? Effect.fail(new Unavailable({ dependency: "storage", retryAfterSeconds: null }))
    : Effect.die(error)

/**
 * Surface an outage as a retryable `Unavailable` and keep every other storage failure a defect: for reads and
 * deletes, where a full quota cannot happen.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const outageFailure = (error: StorageError): Effect.Effect<never, Unavailable> =>
  isStorageOutage(error)
    ? Effect.fail(new Unavailable({ dependency: "storage", retryAfterSeconds: null }))
    : Effect.die(error)
