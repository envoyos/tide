import { Conflict } from "@envoyos/tide-domain/Errors"
import { Effect, Schema } from "effect"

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
 * Surface capacity limits to the uploader while preserving unexpected storage failures for defect reporting.
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const uploadFailure = (error: StorageError) =>
  error.operation === "quota" ? Effect.fail(new Conflict({ reason: "storageFull" })) : Effect.die(error)
