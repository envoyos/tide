/**
 * @since 0.0.1
 */
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as Schema from "effect/Schema"
import { Authentication } from "../Auth.ts"
import { CaptureHealth } from "../capture/CaptureHealth.ts"
import { Rebuild, RebuildRequest, RestoreRequest } from "../capture/Rebuild.ts"
import { Conflict, Forbidden } from "../Errors.ts"

/**
 * How the extension's captures are going, for Settings: a browser's session or a device with `read`. The owner's
 * browser starts a rebuild (`rebuild`, a dry run first) or a restore after a reset (`restore`); each runs as a job,
 * listed by `rebuilds` as it goes. One runs at a time: another start while one runs is `Conflict { rebuildRunning }`
 * with the running one's id.
 *
 * @stability unstable
 * @category groups
 * @since 0.0.1
 */
export class CapturesApi extends HttpApiGroup.make("captures").add(
  HttpApiEndpoint.get("health", "/captures/health", { success: CaptureHealth, error: Forbidden }),
  HttpApiEndpoint.get("rebuilds", "/captures/rebuilds", { success: Schema.Array(Rebuild), error: Forbidden }),
  HttpApiEndpoint.post("rebuild", "/captures/rebuilds", {
    payload: RebuildRequest,
    success: Rebuild,
    error: [Forbidden, Conflict]
  }),
  HttpApiEndpoint.post("restore", "/captures/restores", {
    payload: RestoreRequest,
    success: Rebuild,
    error: [Forbidden, Conflict]
  })
).middleware(Authentication) {}
