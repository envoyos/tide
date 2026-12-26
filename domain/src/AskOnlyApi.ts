/**
 * Tide's contract for Ask alone, for the client its screens load.
 *
 * @since 0.1.0
 */
import * as HttpApi from "effect/http-api/HttpApi"
import { AskApi } from "./api/AskApi.ts"
import { ContractCheck, DefectReporting, MalformedIds, RequestLimits } from "./Contract.ts"

/**
 * Ask's group behind the same middleware and prefix as `CoreApi`.
 *
 * @stability unstable
 * @category api
 * @since 0.1.0
 */
export class AskOnlyApi extends HttpApi.make("tide")
  .add(AskApi)
  .middleware(RequestLimits)
  .middleware(DefectReporting)
  .middleware(MalformedIds)
  .middleware(ContractCheck)
  .prefix("/tide")
{}
