/**
 * @since 0.0.1
 */
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as HttpApiSchema from "effect/http-api/HttpApiSchema"
import * as Schema from "effect/Schema"
import { XHandle } from "../accounts/Account.ts"
import { Authentication } from "../Auth.ts"
import { Forbidden, InvalidRequest, NotFound } from "../Errors.ts"
import { AccountId, XUserId } from "../Ids.ts"
import { Page, PageQuery } from "../Page.ts"
import { Interaction, ListedPerson, PersonDetail, SmartListName, WaitingPerson } from "../people/Person.ts"
import { AccountQuery } from "../Queries.ts"
import { XUser } from "../x/XUser.ts"

/**
 * How many people each smart list of an account holds, the whole list counted.
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const SmartListCounts = Schema.Record(SmartListName, Schema.Int)

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type SmartListCounts = typeof SmartListCounts.Type

/**
 * The people the user's accounts saw: who waits for an answer (closest circle first, then the longest waiting), and the
 * owner's "Done" on one; found by name, handle or bio; each in full with their stats (`person`); the interactions with
 * one account both ways; and the smart lists of an account, page by page or counted (`counts`). Reads take a session or a device with `read`, "Done" `write`.
 *
 * @stability unstable
 * @category groups
 * @since 0.0.1
 */
export class PeopleApi extends HttpApiGroup.make("people").add(
  HttpApiEndpoint.get("waiting", "/people/waiting", {
    query: { account: Schema.optionalKey(AccountId), ...PageQuery },
    success: Page(WaitingPerson),
    error: [Forbidden, NotFound, InvalidRequest]
  }),
  HttpApiEndpoint.post("done", "/people/:xUserId/done", {
    params: { xUserId: XUserId },
    payload: Schema.Struct({ account: AccountId }),
    success: HttpApiSchema.NoContent,
    error: [Forbidden, NotFound]
  }),
  HttpApiEndpoint.get("search", "/people", {
    query: { q: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(100)), ...PageQuery },
    success: Page(XUser),
    error: [Forbidden, InvalidRequest]
  }),
  HttpApiEndpoint.get("person", "/person/:handle", {
    params: { handle: XHandle },
    success: PersonDetail,
    error: [Forbidden, NotFound]
  }),
  HttpApiEndpoint.get("history", "/people/:handle/history", {
    params: { handle: XHandle },
    query: { ...AccountQuery, ...PageQuery },
    success: Page(Interaction),
    error: [Forbidden, NotFound, InvalidRequest]
  }),
  HttpApiEndpoint.get("counts", "/lists", {
    query: AccountQuery,
    success: SmartListCounts,
    error: [Forbidden, NotFound]
  }),
  HttpApiEndpoint.get("list", "/lists/:list", {
    params: { list: SmartListName },
    query: { ...AccountQuery, ...PageQuery },
    success: Page(ListedPerson),
    error: [Forbidden, NotFound, InvalidRequest]
  })
).middleware(Authentication) {}
