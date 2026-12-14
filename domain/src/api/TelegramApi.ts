/**
 * @since 0.0.1
 */
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as HttpApiSchema from "effect/http-api/HttpApiSchema"
import * as Schema from "effect/Schema"
import { Authentication } from "../Auth.ts"
import { Conflict, Forbidden, Unavailable } from "../Errors.ts"

/**
 * The chat the user's messages go to, when one is linked.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class TelegramLink extends Schema.Class<TelegramLink>("@envoyos/tide-domain/api/TelegramApi/TelegramLink")({
  name: Schema.NullOr(Schema.String),
  linkedAt: Schema.DateTimeUtc
}) {}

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
