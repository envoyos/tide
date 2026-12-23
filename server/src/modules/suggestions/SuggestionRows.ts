import { SuggestionEvent } from "@envoyos/tide-domain/suggestions/Events"
import { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import type { suggestionEvents, suggestions } from "./tables.ts"

/**
 * A row of `suggestions`.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Row = typeof suggestions.$inferSelect

/**
 * A row of `suggestion_events`.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type EventRow = typeof suggestionEvents.$inferSelect

/**
 * A suggestion's row as the domain's suggestion.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const toSuggestion = (row: Row) =>
  new Suggestion({
    id: row.id,
    accountId: row.accountId,
    kind: row.kind,
    status: row.status,
    draft: row.draft,
    yourDraft: row.yourDraft,
    why: row.why,
    priority: row.priority,
    targetPostId: row.targetPostId,
    targetAuthorId: row.targetAuthorId,
    suggestedAt: row.suggestedAt,
    scheduledAt: row.scheduledAt,
    expiresAt: row.expiresAt,
    postedPostId: row.postedPostId,
    postedAt: row.postedAt,
    match: row.match,
    outcome: row.outcome,
    origin: row.origin,
    lastNote: row.lastNote,
    conversationId: row.conversationId,
    tags: row.tags,
    links: row.links ?? [],
    experiment: row.experimentId === null || row.arm === null
      ? null
      : { id: row.experimentId, arm: row.arm },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  })

/**
 * An event's row as the domain's event.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const toEvent = (row: EventRow) =>
  new SuggestionEvent({
    id: row.id,
    suggestionId: row.suggestionId,
    at: row.at,
    by: row.by,
    data: row.data
  })
