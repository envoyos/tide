import type { installed } from "@envoyos/runtime/Installed"
import { Write } from "@envoyos/tide-domain/trial/Workspace"
import { ByteSize, Effect, Layer, Schema } from "effect"
import { HttpIncomingMessage, HttpRouter, HttpServerResponse } from "effect/http"

import { workspace } from "./Workspace.ts"

const failure = (status: number) => HttpServerResponse.empty({ status })
const endpoint = (method: "GET" | "POST") =>
  HttpRouter.add(method, "/trial/workspace", (request) =>
    Effect.gen(function*() {
      const write = method === "POST" ?
        yield* request.json.pipe(
          Effect.provideService(HttpIncomingMessage.MaxBodySize, ByteSize.kibibytes(32)),
          Effect.flatMap(Schema.decodeUnknownEffect(Write, { onExcessProperty: "error" })),
          Effect.mapError(() => ({ _tag: "Invalid" } as const))
        ) :
        undefined
      return HttpServerResponse.jsonUnsafe(yield* workspace(write))
    }).pipe(
      Effect.timeout("10 seconds"),
      Effect.catch((error) =>
        Effect.succeed(failure(
          error._tag === "Invalid"
            ? 400
            : error._tag === "TrialError"
            ? error.status
            : error._tag === "AccessDenied"
            ? 403
            : 503
        ))
      )
    ))

/** @internal This is the entire surface authorized by a tester invitation. */
export const trialRoutes = (auth: Pick<Effect.Success<ReturnType<typeof installed>>, "protectWith">) =>
  Layer.mergeAll(endpoint("GET"), endpoint("POST")).pipe(
    Layer.provide(auth.protectWith((request, actor) =>
      actor.kind === "guest"
        ? { operation: request.method === "POST" ? "trial.write" : "trial.read", resource: "trial" }
        : undefined
    ))
  )
