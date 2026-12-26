/**
 * What the object store answers with: objects, files as Core keeps them, and uploads.
 *
 * @stability unstable
 * @since 0.1.0
 */
import type { ObjectId } from "@envoyos/sdk/Identifiers"

/**
 * An object: its bytes and their media type.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface StoredObject {
  readonly body: Uint8Array
  readonly contentType: string
}

/**
 * What the store says about an object without reading it: its size and media type.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ObjectHead {
  readonly bytes: number
  readonly contentType: string
}

/**
 * An object in a listing: its key and size in bytes.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface ListedObject {
  readonly key: string
  readonly bytes: number
}

/**
 * A file as Core keeps it, found without Tide's key index: its Core id, name (the last segment of its key), size,
 * digest and media type.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface PublishedFile {
  readonly id: ObjectId
  readonly name: string
  readonly bytes: number
  readonly sha256: string
  readonly contentType: string
}

/**
 * An upload Core holds room for: its id, the signed PUT URL of each part in order, the size of every part but the
 * last, and when the URLs stop working (epoch milliseconds).
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export interface PendingUpload {
  readonly id: string
  readonly parts: readonly [string, ...Array<string>]
  readonly partSize: number
  readonly expiresAt: number
}

/**
 * What publishing an upload found: a part not sent yet or a reservation that expired (`Missing`), bytes that don't
 * match the declared size and digest (`Rejected`), or the published object.
 *
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Publication =
  | { readonly _tag: "Missing" }
  | { readonly _tag: "Rejected" }
  | ({ readonly _tag: "Published" } & ObjectHead)
