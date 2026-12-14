import { Schema } from "effect"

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
