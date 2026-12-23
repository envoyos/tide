import { DocumentView } from "@envoyos/sdk/Sharing"
import { MediaId, type SuggestionId } from "@envoyos/tide-domain/Ids"
import type { ReviewId } from "@envoyos/tide-domain/review/Review"
import { foreignKey, index, pgTable, uuid } from "drizzle-orm/pg-core"
import { Schema } from "effect"
import { dateTimeUtc, jsonbSchema, typeId } from "../../platform/db/columns.ts"
import { suggestions } from "../suggestions/tables.ts"
import { userId } from "../users/tables.ts"

/** @internal One approved projection per link. Link secrets stay with Share. */
export const draftReviews = pgTable("draft_reviews", {
  id: uuid("id").primaryKey().$type<ReviewId>(),
  userId: userId(),
  suggestionId: typeId<SuggestionId>("suggestion")("suggestion_id").notNull(),
  expiresAt: dateTimeUtc("expires_at").notNull(),
  view: jsonbSchema(DocumentView)("view").notNull(),
  media: jsonbSchema(Schema.Array(MediaId))("media").notNull()
}, (table) => [
  index("draft_reviews_user_suggestion_idx").on(table.userId, table.suggestionId),
  index("draft_reviews_expires_idx").on(table.expiresAt),
  foreignKey({ columns: [table.userId, table.suggestionId], foreignColumns: [suggestions.userId, suggestions.id] })
    .onDelete("cascade")
])
