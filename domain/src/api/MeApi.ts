/**
 * @since 0.0.1
 */
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint"
import * as HttpApiGroup from "effect/http-api/HttpApiGroup"
import * as HttpApiSchema from "effect/http-api/HttpApiSchema"
import * as Schema from "effect/Schema"
import { Authentication } from "../Auth.ts"
import { Conflict, Forbidden } from "../Errors.ts"
import { StorageUsage } from "../media/StoredMedia.ts"
import { User, UserName } from "../users/User.ts"

const Photo = Schema.Struct({
  image: Schema.NullOr(Schema.Uint8ArrayFromBase64.check(
    Schema.isMaxLength(128 * 1024),
    Schema.makeFilter((bytes) =>
      bytes.length > 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 &&
        bytes.at(-1) === 217 || "Expected a JPEG photo"
    )
  ))
})

/**
 * Owner profile, photo and storage usage.
 *
 * @stability unstable
 * @category groups
 * @since 0.0.1
 */
export class MeApi extends HttpApiGroup.make("me").add(
  HttpApiEndpoint.get("preferences", "/me/preferences", {
    success: Schema.Record(Schema.String, Schema.Json),
    error: Forbidden
  }),
  HttpApiEndpoint.put("setPreference", "/me/preferences", {
    payload: Schema.Struct({
      key: Schema.String.check(
        Schema.isPattern(
          /^(?:theme|accent|accounts\.selected|suggestions\.order|health\.hidden|table\.growth\.(?:posts|topPosts)\.(?:sort|hidden))$/
        )
      ),
      value: Schema.Json.check(Schema.makeFilter((value) => JSON.stringify(value).length <= 16384))
    }),
    success: HttpApiSchema.NoContent,
    error: Forbidden
  }),
  HttpApiEndpoint.get("photo", "/me/photo", { success: Photo, error: Forbidden }),
  HttpApiEndpoint.put("setPhoto", "/me/photo", {
    payload: Photo,
    success: HttpApiSchema.NoContent,
    error: [Forbidden, Conflict]
  }),
  HttpApiEndpoint.patch("rename", "/me", {
    payload: Schema.Struct({ name: UserName }),
    success: User,
    error: Forbidden
  }),
  HttpApiEndpoint.get("storage", "/me/storage", { success: StorageUsage, error: Forbidden })
).middleware(Authentication) {}
