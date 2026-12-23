/**
 * @since 0.0.1
 */
import { Link } from "@envoyos/sdk/Telegram"
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as HttpApiSchema from "effect/http-api/HttpApiSchema"
import * as Schema from "effect/Schema"
import * as Struct from "effect/Struct"
import { Authentication } from "../Auth.ts"
import { Conflict, Forbidden, Unavailable } from "../Errors.ts"

/**
 * When the owner's chat was linked, in Unix milliseconds. The issuer's chat reference stays on the server.
 *
 * @stability unstable
 * @category schemas
 * @since 0.1.0
 */
export const TelegramLink = Link.members[0].mapFields(Struct.pick(["linkedAt"]))

/**
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type TelegramLink = typeof TelegramLink.Type

/**
 * Check the shared bot link and send a test notification. Pairing belongs to Console.
 * @stability unstable
 * @category groups
 * @since 0.0.1
 */
export class TelegramApi extends HttpApiGroup.make("telegram").add(
  HttpApiEndpoint.get("link", "/telegram/link", {
    success: Schema.NullOr(TelegramLink),
    error: [Forbidden, Unavailable]
  }),
  HttpApiEndpoint.post("test", "/telegram/test", {
    success: HttpApiSchema.NoContent,
    error: [Forbidden, Conflict, Unavailable]
  })
).middleware(Authentication) {}
