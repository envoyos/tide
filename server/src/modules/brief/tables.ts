import { pgTable, primaryKey, text } from "drizzle-orm/pg-core"
import { dateTimeUtc, day } from "../../platform/db/columns.ts"
import { userId } from "../users/tables.ts"

/**
 * The morning brief's text, one per user and day (`YYYY-MM-DD` in the user's time zone): written once, before the
 * digest, so Home and Telegram say the same thing and the model is paid once.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const morningBriefs = pgTable("morning_briefs", {
  userId: userId(),
  day: day("day").notNull(),
  text: text("text").notNull(),
  model: text("model").notNull(),
  generatedAt: dateTimeUtc("generated_at").notNull()
}, (table) => [primaryKey({ columns: [table.userId, table.day] })])
