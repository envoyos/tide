import { AuditEventKind } from "@envoyos/tide-domain/audit/AuditEvent"
import type { AuditEventId } from "@envoyos/tide-domain/Ids"
import { pgTable, primaryKey, text } from "drizzle-orm/pg-core"
import { dateTimeUtc, typeId } from "../../platform/db/columns.ts"
import { userId } from "../users/tables.ts"

/**
 * Each user's security log, written in the transaction of what it records (`AuditLog.record`).
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const auditEvents = pgTable("audit_events", {
  userId: userId(),
  id: typeId<AuditEventId>("audit")("id").notNull(),
  kind: text("kind", { enum: AuditEventKind.literals }).notNull(),
  summary: text("summary").notNull(),
  /** The browser ("Chrome on Mac") or device ("T3 on the VPS") it came from. */
  from: text("from").notNull(),
  at: dateTimeUtc("at").notNull()
}, (table) => [primaryKey({ columns: [table.userId, table.id] })])
