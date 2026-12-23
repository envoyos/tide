/**
 * Tide owns logical keys. EnvoyOS owns immutable bytes and the uploads that publish them.
 * @stability unstable
 * @since 0.0.1
 */
import type { ObjectId } from "@envoyos/sdk/Identifiers"
import { integer, pgTable, text, uuid } from "drizzle-orm/pg-core"

/** @internal */
export const files = pgTable("files", {
  key: text().primaryKey(),
  // Core's object ID for the stored version.
  id: uuid().$type<ObjectId>().notNull(),
  sha256: text().notNull(),
  bytes: integer().notNull(),
  contentType: text().notNull()
})

/** Preserve the same upstream retry key across process restarts until the write commits or is deleted. */
export const fileWrites = pgTable("file_writes", {
  key: text().primaryKey(),
  attempt: uuid().notNull(),
  fingerprint: text().notNull()
})
