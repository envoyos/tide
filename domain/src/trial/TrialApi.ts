/**
 * The whole HTTP surface an invited tester can reach, apart from the owner's `TideApi`. A refusal is a status with an
 * empty body, the way the EnvoyOS runtime answers one in front of it, so both decode the same.
 *
 * @since 0.1.0
 */
import * as HttpApi from "effect/http-api/HttpApi"
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as HttpApiSchema from "effect/http-api/HttpApiSchema"
import * as Schema from "effect/Schema"
import { DefectReporting } from "../Contract.ts"
import { PayloadTooLarge } from "../Errors.ts"
import { TrialSession, Write } from "./Workspace.ts"

/**
 * The tester's session ended, or was never there.
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class TrialSignedOut
  extends Schema.TaggedError<TrialSignedOut>("@envoyos/tide-domain/trial/TrialApi/TrialSignedOut")(
    "TrialSignedOut",
    {},
    { httpApiStatus: 401 }
  )
{}

/**
 * The invitation doesn't allow this: it was revoked, changed or expired, or it only reads.
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class TrialEnded extends Schema.TaggedError<TrialEnded>("@envoyos/tide-domain/trial/TrialApi/TrialEnded")(
  "TrialEnded",
  {},
  { httpApiStatus: 403 }
) {}

/**
 * The drafts changed since the revision this edit is based on.
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class TrialChanged extends Schema.TaggedError<TrialChanged>("@envoyos/tide-domain/trial/TrialApi/TrialChanged")(
  "TrialChanged",
  {},
  { httpApiStatus: 409 }
) {}

/**
 * The trial holds all the drafts it can.
 *
 * @stability unstable
 * @category errors
 * @since 0.1.0
 */
export class TrialFull extends Schema.TaggedError<TrialFull>("@envoyos/tide-domain/trial/TrialApi/TrialFull")(
  "TrialFull",
  {},
  { httpApiStatus: 422 }
) {}

const refusals = [
  TrialSignedOut.pipe(HttpApiSchema.asNoContent({ decode: () => new TrialSignedOut() })),
  TrialEnded.pipe(HttpApiSchema.asNoContent({ decode: () => new TrialEnded() }))
] as const

/**
 * The tester's own fictional workspace: `open` reads it, made on the first read, and `save` changes one draft of it.
 *
 * @stability unstable
 * @category groups
 * @since 0.1.0
 */
export class TrialGroup extends HttpApiGroup.make("trial").add(
  HttpApiEndpoint.get("open", "/trial/workspace", { success: TrialSession, error: refusals }),
  HttpApiEndpoint.post("save", "/trial/workspace", {
    payload: Write,
    success: TrialSession,
    error: [
      ...refusals,
      TrialChanged.pipe(HttpApiSchema.asNoContent({ decode: () => new TrialChanged() })),
      TrialFull.pipe(HttpApiSchema.asNoContent({ decode: () => new TrialFull() })),
      PayloadTooLarge
    ]
  }).annotate(HttpApi.PayloadParseOptions, { onExcessProperty: "error" })
) {}

/**
 * @stability unstable
 * @category api
 * @since 0.1.0
 */
export class TrialApi extends HttpApi.make("tide-trial").add(TrialGroup).middleware(DefectReporting) {}
