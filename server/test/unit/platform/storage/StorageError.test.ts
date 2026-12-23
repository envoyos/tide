import { assert, describe, it } from "@effect/vitest"
import { IssuerUnavailable } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { StorageFailure } from "@envoyos/sdk/Storage"
import { Conflict, Unavailable } from "@envoyos/tide-domain/Errors"
import { Effect, Exit } from "effect"

import { StorageError, uploadFailure } from "../../../../src/platform/storage/StorageError.ts"

describe("uploadFailure", () => {
  it.effect("answers a full quota with Conflict, an outage with a retryable Unavailable, and anything else dies", () =>
    Effect.gen(function*() {
      const outcome = (error: StorageError) => Effect.exit(uploadFailure(error))
      const unavailable = Exit.fail(new Unavailable({ dependency: "storage", retryAfterSeconds: null }))

      assert.deepStrictEqual(
        yield* outcome(new StorageError({ operation: "quota", cause: "capacity" })),
        Exit.fail(new Conflict({ reason: "storageFull" }))
      )
      for (
        const cause of [new StorageFailure({ reason: "Unavailable" }), new IssuerUnavailable(), new AccessDenied()]
      ) {
        assert.deepStrictEqual(yield* outcome(new StorageError({ operation: "put", cause })), unavailable)
      }
      for (const cause of [new StorageFailure({ reason: "Integrity" }), "owner", "superseded"]) {
        const error = new StorageError({ operation: "put", cause })
        assert.deepStrictEqual(yield* outcome(error), Exit.die(error))
      }
    }))
})
