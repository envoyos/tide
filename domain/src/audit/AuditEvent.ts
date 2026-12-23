/**
 * A user's security log: what happened to their devices and X accounts, and from where. Core keeps sign-ins, sessions
 * and passkeys.
 *
 * @since 0.0.1
 */
import * as Schema from "effect/Schema"
import { AuditEventId } from "../Ids.ts"

/**
 * What happened.
 *
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const AuditEventKind = Schema.Literals([
  "deviceCreated",
  "deviceRenamed",
  "deviceRevoked",
  "accountVerified",
  "accountDeleted"
]).pipe(Schema.annotate({ identifier: "@envoyos/tide-domain/audit/AuditEvent/AuditEventKind" }))

/**
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export type AuditEventKind = typeof AuditEventKind.Type

/**
 * An entry of the log: what happened in words ("Verified @maya"), the browser or device it came from, and
 * when.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export class AuditEvent extends Schema.Class<AuditEvent>("@envoyos/tide-domain/audit/AuditEvent/AuditEvent")({
  id: AuditEventId,
  kind: AuditEventKind,
  summary: Schema.String,
  from: Schema.String,
  at: Schema.DateTimeUtc
}) {}
