/**
 * The version of the HTTP contract. Bump it when a change breaks clients built against the previous one; clients send
 * it in the `x-contract-version` header and are told to reload (the web app) or update (the extension) on a mismatch.
 *
 * @since 0.0.1
 */
import * as HttpApiMiddleware from "effect/http-api/HttpApiMiddleware"
import { ClientOutdated, Internal, NotFound, PayloadTooLarge, RateLimited, Unavailable } from "./Errors.ts"

/**
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ContractVersion = 4

/**
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const TideRelease = "0.1.0-beta.2"

/**
 * Chromium derives this ID from the public key in the unpacked extension manifest.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const extensionId = "jcbcablfcefaegbmofdcnejcilajdpif"

/**
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const contractVersionHeader = "x-contract-version"

/**
 * Fails a request whose `x-contract-version` differs from {@link ContractVersion}. Requests without the header (curl,
 * the docs page) pass.
 *
 * @stability unstable
 * @category middleware
 * @since 0.0.1
 */
export class ContractCheck
  extends HttpApiMiddleware.Service<ContractCheck>()("@envoyos/tide-domain/Contract/ContractCheck", {
    error: ClientOutdated
  })
{}

/**
 * Turns an unexpected failure (a defect) into {@link Internal} with the request id, so clients get a typed error and
 * the details stay in the server logs, or into {@link Unavailable} when the database was down and a retry can succeed.
 *
 * @stability unstable
 * @category middleware
 * @since 0.0.1
 */
export class DefectReporting extends HttpApiMiddleware.Service<DefectReporting>()(
  "@envoyos/tide-domain/Contract/DefectReporting",
  { error: [Internal, Unavailable] }
) {}

/**
 * Answers a path id that can't be one (`/tide/accounts/not-an-id`) as {@link NotFound}: no record has that id, so the
 * answer is the one an unknown id gets, with the API's error body, rather than a bare 400.
 *
 * @stability unstable
 * @category middleware
 * @since 0.0.1
 */
export class MalformedIds extends HttpApiMiddleware.Service<MalformedIds>()(
  "@envoyos/tide-domain/Contract/MalformedIds",
  { error: NotFound }
) {}

/**
 * The refusals any request can get before its endpoint runs: too many requests of its kind ({@link RateLimited}) or a
 * body over its route's limit ({@link PayloadTooLarge}). The server answers them in front of the API; declaring them
 * here puts them in every endpoint's errors, so typed clients decode them.
 *
 * @stability unstable
 * @category middleware
 * @since 0.1.0
 */
export class RequestLimits extends HttpApiMiddleware.Service<RequestLimits>()(
  "@envoyos/tide-domain/Contract/RequestLimits",
  { error: [RateLimited, PayloadTooLarge] }
) {}
