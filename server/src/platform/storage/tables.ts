/**
 * Tide owns logical keys and temporary upload tickets. EnvoyOS owns immutable bytes.
 * @stability unstable
 * @since 0.0.1
 */
import type { ObjectId } from "@envoyos/sdk/Identifiers"
import { bigint, integer, pgTable, text, uuid } from "drizzle-orm/pg-core"

/** @internal */
export const files = pgTable("files", {
  key: text().primaryKey(),
  // Core's object ID for the stored version.
  id: uuid().$type<ObjectId>().notNull(),
  sha256: text().notNull(),
  bytes: integer().notNull(),
  contentType: text().notNull()
})

/** @internal */
export const transfers = pgTable("transfers", {
  digest: text().primaryKey(),
  key: text().notNull(),
  upload: integer().notNull(),
  expires: bigint({ mode: "number" }).notNull(),
  bytes: integer().notNull(),
  contentType: text().notNull(),
  body: text()
})

/** Preserve the same upstream retry key across process restarts until the write commits or is deleted. */
export const fileWrites = pgTable("file_writes", {
  key: text().primaryKey(),
  attempt: uuid().notNull(),
  fingerprint: text().notNull()
})
