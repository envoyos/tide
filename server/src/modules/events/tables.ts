import { integer, pgTable } from "drizzle-orm/pg-core"
import { userId } from "../users/tables.ts"

/**
 * How many changes each owner's live views have seen. Each change raises it by one, so a stream that reads a jump of
 * more than one knows it missed a change made in another process.
 *
 * @stability unstable
 * @category operations
 * @since 0.1.0
 */
export const liveRevisions = pgTable("live_revisions", {
  userId: userId().primaryKey(),
  revision: integer("revision").notNull()
})
