import type { AccountId, CaptureId, XUserId } from "@envoyos/tide-domain/Ids"
import type { XRelationship, XUser } from "@envoyos/tide-domain/x/XUser"
import type * as DateTime from "effect/DateTime"

/**
 * A person as a capture showed them, at `seenAt`; `unknown` is what the capture didn't hold of their profile.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface SeenPerson {
  readonly user: XUser
  readonly seenAt: DateTime.Utc
  readonly unknown?: ReadonlyArray<keyof XUser> | undefined
}

/**
 * How a person stood towards one of the user's accounts, as of `seenAt`.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface RelationshipSeen {
  readonly accountId: AccountId
  readonly xUserId: XUserId
  readonly relationship: XRelationship
  readonly seenAt: DateTime.Utc
}

/**
 * A person X recommended to one of the user's accounts, in one capture.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface RecommendationSeen {
  readonly accountId: AccountId
  readonly captureId: CaptureId
  readonly xUserId: XUserId
  readonly at: DateTime.Utc
}
