/**
 * Tide product routes on the shared workspace API host under `/tide`.
 *
 * @since 0.0.1
 */
import * as HttpApi from "effect/http-api/HttpApi"
import * as OpenApi from "effect/http-api/OpenApi"
import { AskOnlyApi } from "./AskOnlyApi.ts"
import { TideRelease } from "./Contract.ts"
import { CoreApi } from "./CoreApi.ts"

/**
 * The contract the server implements and the extension calls. The web app loads its two parts apart: `CoreApi` at
 * startup, `AskOnlyApi` with the first Ask screen.
 *
 * @stability unstable
 * @category api
 * @since 0.0.1
 */
export class TideApi extends HttpApi.make("tide")
  .addHttpApi(CoreApi)
  .addHttpApi(AskOnlyApi)
  .annotateMerge(OpenApi.annotations({ title: "tide API", version: TideRelease }))
{}
