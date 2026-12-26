import type { installed } from "@envoyos/runtime/Installed"
import { Unavailable } from "@envoyos/tide-domain/Errors"
import { TrialApi, TrialChanged, TrialEnded, TrialFull } from "@envoyos/tide-domain/trial/TrialApi"
import type { Write } from "@envoyos/tide-domain/trial/Workspace"
import { Effect, Layer, Schema } from "effect"
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder"

import { BodyLimitMiddleware } from "../../platform/http/BodyLimit.ts"
import { DefectReportingLive, RequestLimitsLive } from "../../platform/http/Contract.ts"
import { workspace } from "./Workspace.ts"

const isRefusal = Schema.is(Schema.Union([TrialEnded, TrialChanged, TrialFull, Unavailable]))

const answer = (write?: typeof Write.Type) =>
  workspace(write).pipe(
    Effect.timeout("10 seconds"),
    // The runtime refuses a revoked invitation. A failed query or an unreachable issuer dies, for `DefectReporting`.
    Effect.catchTags({
      AccessDenied: () => Effect.fail(new TrialEnded()),
      TimeoutError: (error) =>
        Effect.logWarning("A trial request took too long", error).pipe(
          Effect.andThen(Effect.fail(new Unavailable({ dependency: "database", retryAfterSeconds: null })))
        )
    }),
    Effect.catch((error) => isRefusal(error) ? Effect.fail(error) : Effect.die(error))
  )

const TrialHandlers = HttpApiBuilder.group(TrialApi, "trial", (handlers) =>
  handlers.handleAll({
    // Only an edit can be based on old drafts or be one too many.
    open: () => answer().pipe(Effect.catchTag(["TrialChanged", "TrialFull"], Effect.die)),
    save: ({ payload }) => answer(payload)
  }))

/** @internal This is the entire surface authorized by a tester invitation. */
export const trialRoutes = (auth: Pick<Effect.Success<ReturnType<typeof installed>>, "protectWith">) =>
  HttpApiBuilder.layer(TrialApi).pipe(
    Layer.provide(TrialHandlers),
    Layer.provide([DefectReportingLive, RequestLimitsLive]),
    Layer.provide(BodyLimitMiddleware),
    Layer.provide(auth.protectWith((request, actor) =>
      actor.kind === "guest"
        ? { operation: request.method === "POST" ? "trial.write" : "trial.read", resource: "trial" }
        : undefined
    ))
  )
