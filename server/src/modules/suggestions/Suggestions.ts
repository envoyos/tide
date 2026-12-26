import { Created, type Scheduled, type SuggestionDetail } from "@envoyos/tide-domain/api/SuggestionsApi"
import { Conflict, InvalidRequest, NotFound } from "@envoyos/tide-domain/Errors"
import { type ConversationId, SuggestionId, type UserId, type XUserId } from "@envoyos/tide-domain/Ids"
import type { Origin } from "@envoyos/tide-domain/Origin"
import { type Draft, sameDraft } from "@envoyos/tide-domain/suggestions/Draft"
import type { DraftPatch } from "@envoyos/tide-domain/suggestions/Events"
import { answersPost, expiryOf } from "@envoyos/tide-domain/suggestions/Kinds"
import {
  effectiveDraft,
  isOpen,
  OpenStatus,
  restorable,
  type SkipReason
} from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion, SuggestionChanges, SuggestionInput } from "@envoyos/tide-domain/suggestions/Suggestion"
import { and, desc, eq, inArray, lt } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import { typeid } from "typeid-js"
import { Database } from "../../platform/db/Database.ts"
import type { Page } from "../../platform/db/Keyset.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { LiveEvents } from "../events/LiveEvents.ts"
import { ExperimentArms } from "../experiments/ExperimentArms.ts"
import { posts } from "../posts/tables.ts"
import { Related } from "./Related.ts"
import { isOpenTargetTaken, record, SuggestionMoves } from "./SuggestionMoves.ts"
import { type SuggestionQuery, SuggestionReads } from "./SuggestionReads.ts"
import { type Row, toSuggestion } from "./SuggestionRows.ts"
import { SuggestionScheduling } from "./SuggestionScheduling.ts"
import { suggestionEvents, suggestions } from "./tables.ts"

const EXPIRY: Origin = { kind: "server", reason: "expiry" }

/**
 * Suggestions and their life. `create` refuses only on facts (an account or target that isn't the user's, a time
 * already past, a reply or quote already open for the same account and post) and answers with related facts. Every
 * move is checked against the lifecycle (`Conflict { statusNotAllowed }` otherwise) and kept as an event. The author
 * revises (`update`) only while proposed and the owner hasn't edited it; the owner's version (`edit`) sits beside the
 * author's draft, and the author's draft again clears it.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Suggestions extends Context.Service<Suggestions, {
  readonly create: (
    userId: UserId,
    by: Origin,
    input: SuggestionInput,
    /** `conversationId`: the Ask conversation it comes from (an `ask` origin names its own). */
    options: { readonly dryRun: boolean; readonly conversationId?: ConversationId | undefined }
  ) => Effect.Effect<Created, NotFound | Conflict | InvalidRequest>
  readonly list: (userId: UserId, query: SuggestionQuery) => Effect.Effect<Page<Suggestion>, NotFound | InvalidRequest>
  readonly get: (userId: UserId, id: SuggestionId) => Effect.Effect<SuggestionDetail, NotFound>
  /** The author's revision: only while proposed and while the owner hasn't edited it. */
  readonly update: (
    userId: UserId,
    by: Origin,
    id: SuggestionId,
    changes: SuggestionChanges
  ) => Effect.Effect<Suggestion, NotFound | Conflict | InvalidRequest>
  /** The owner's version, kept beside the author's draft; the author's draft again clears it. */
  readonly edit: (
    userId: UserId,
    by: Origin,
    id: SuggestionId,
    draft: Draft
  ) => Effect.Effect<Suggestion, NotFound | Conflict | InvalidRequest>
  readonly keep: (userId: UserId, by: Origin, id: SuggestionId) => Effect.Effect<Suggestion, NotFound | Conflict>
  readonly schedule: (
    userId: UserId,
    by: Origin,
    id: SuggestionId,
    at: DateTime.Utc
  ) => Effect.Effect<Scheduled, NotFound | Conflict>
  readonly unschedule: (userId: UserId, by: Origin, id: SuggestionId) => Effect.Effect<Suggestion, NotFound | Conflict>
  readonly skip: (
    userId: UserId,
    by: Origin,
    id: SuggestionId,
    reasons: ReadonlyArray<SkipReason>,
    note: string | undefined
  ) => Effect.Effect<Suggestion, NotFound | Conflict>
  /** Undoes a skip, within `RESTORE_WINDOW` (`Conflict { restoreWindowPassed }` after). */
  readonly restore: (userId: UserId, by: Origin, id: SuggestionId) => Effect.Effect<Suggestion, NotFound | Conflict>
  /** The owner's note for the agent, on a suggestion in any status; `null` clears it. */
  readonly note: (
    userId: UserId,
    by: Origin,
    id: SuggestionId,
    text: string | null
  ) => Effect.Effect<Suggestion, NotFound>
  /** Its author takes back a proposal, with why; the owner skips instead (`Conflict { statusNotAllowed }`). */
  readonly withdraw: (
    userId: UserId,
    by: Origin,
    id: SuggestionId,
    why: string
  ) => Effect.Effect<Suggestion, NotFound | Conflict>
  /** Expires the user's open suggestions past their time: the expiry cron. Returns how many. */
  readonly expire: (userId: UserId) => Effect.Effect<number>
}>()("@envoyos/tide-server/Suggestions") {
  static readonly layer = Layer.effect(
    Suggestions,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const live = yield* LiveEvents
      const related = yield* Related
      const arms = yield* ExperimentArms
      const { move, openTarget } = yield* SuggestionMoves
      const reads = yield* SuggestionReads
      const scheduling = yield* SuggestionScheduling

      const create = Effect.fn("Suggestions.create")(function*(
        userId: UserId,
        by: Origin,
        input: SuggestionInput,
        options: { readonly dryRun: boolean; readonly conversationId?: ConversationId | undefined }
      ) {
        yield* accounts.get(userId, input.account)
        const now = yield* DateTime.now
        const targetPostId = input.targetPostId ?? null

        // A reply, mention reply or quote answers a post the user's captures hold.
        let target: { readonly author: XUserId; readonly at: DateTime.Utc } | undefined
        if (answersPost(input.kind) && targetPostId !== null) {
          const [post] = yield* db.select({ author: posts.authorXUserId, at: posts.createdAt }).from(posts).where(
            and(eq(posts.userId, userId), eq(posts.xPostId, targetPostId))
          ).pipe(Effect.orDie)
          if (post === undefined) return yield* new NotFound({ resource: "post", id: targetPostId })
          target = { author: post.author, at: post.at }
        }

        const expiresAt = input.expiresAt ?? expiryOf(input.kind, now, target?.at ?? null)
        if (!DateTime.isGreaterThan(expiresAt, now)) {
          return yield* new InvalidRequest({ field: "expiresAt", problem: "outOfRange" })
        }
        if (target !== undefined) {
          const taken = yield* openTarget(userId, input.account, targetPostId!)
          if (taken !== undefined) return yield* taken
        }
        if (input.experiment !== undefined) yield* arms.check(userId, input.account, input.experiment)

        const facts = yield* related.of(userId, { draft: input.draft, targetPostId })
        const row: Row = {
          userId,
          id: SuggestionId.make(typeid("suggestion").toString()),
          accountId: input.account,
          kind: input.kind,
          status: "proposed",
          draft: input.draft,
          yourDraft: null,
          why: input.why ?? null,
          priority: input.priority ?? "today",
          targetPostId,
          targetAuthorId: target?.author ?? null,
          suggestedAt: input.suggestedAt ?? null,
          scheduledAt: null,
          expiresAt,
          postedPostId: null,
          postedAt: null,
          match: null,
          outcome: null,
          origin: by,
          lastNote: null,
          cycleId: by.kind === "cycle" || by.kind === "model" ? (by.cycleId ?? null) : null,
          conversationId: options.conversationId ?? (by.kind === "ask" ? by.conversationId : null),
          tags: null,
          links: input.links === undefined || input.links.length === 0 ? null : input.links,
          experimentId: input.experiment?.id ?? null,
          arm: input.experiment?.arm ?? null,
          createdAt: now,
          updatedAt: now
        }
        if (options.dryRun) return new Created({ suggestion: toSuggestion(row), related: facts, saved: false })

        yield* db.transaction(Effect.fnUntraced(function*(tx) {
          yield* tx.insert(suggestions).values(row)
          yield* record(tx, userId, row.id, by, { kind: "created", draft: input.draft }, now)
        })).pipe(
          Effect.catch((error) =>
            isOpenTargetTaken(error)
              ? Effect.flatMap(
                openTarget(userId, input.account, targetPostId!),
                (taken) => taken === undefined ? Effect.die(error) : Effect.fail(taken)
              )
              : Effect.die(error)
          )
        )
        yield* live.publish(userId, "suggestion.created")
        return new Created({ suggestion: toSuggestion(row), related: facts, saved: true })
      })

      const update = Effect.fn("Suggestions.update")(function*(
        userId: UserId,
        by: Origin,
        id: SuggestionId,
        changes: SuggestionChanges
      ) {
        // The owner's word on a draft is `edit`: an author revises its own proposal while it waits.
        if (by.kind === "owner") return yield* new Conflict({ reason: "statusNotAllowed" })
        return yield* move<Conflict | InvalidRequest>(userId, by, id, {
          to: (row) => row.status,
          allowed: (row) => row.status === "proposed",
          refuse: (row) =>
            row.yourDraft !== null
              ? new Conflict({ reason: "editedByOwner" })
              : changes.draft !== undefined && changes.draft.kind !== row.kind
              ? new InvalidRequest({ field: "draft", problem: "invalid" })
              : undefined,
          changes: () => ({ ...changes }),
          event: (before, after) => {
            const was: { -readonly [K in keyof DraftPatch]: DraftPatch[K] } = {}
            const is: { -readonly [K in keyof DraftPatch]: DraftPatch[K] } = {}
            if (!sameDraft(before.draft, after.draft)) [was.draft, is.draft] = [before.draft, after.draft]
            if (before.why !== after.why) [was.why, is.why] = [before.why, after.why]
            if (before.priority !== after.priority) [was.priority, is.priority] = [before.priority, after.priority]
            if (!DateTime.Equivalence(before.expiresAt, after.expiresAt)) {
              ;[was.expiresAt, is.expiresAt] = [before.expiresAt, after.expiresAt]
            }
            if (before.suggestedAt?.epochMilliseconds !== after.suggestedAt?.epochMilliseconds) {
              ;[was.suggestedAt, is.suggestedAt] = [before.suggestedAt, after.suggestedAt]
            }
            return Object.keys(is).length === 0 ? undefined : { kind: "updated", before: was, after: is }
          }
        })
      })

      const edit = Effect.fn("Suggestions.edit")((userId: UserId, by: Origin, id: SuggestionId, draft: Draft) =>
        move<InvalidRequest>(userId, by, id, {
          to: (row) => row.status,
          allowed: (row) => isOpen(row.status),
          refuse: (row) =>
            draft.kind === row.kind ? undefined : new InvalidRequest({ field: "draft", problem: "invalid" }),
          changes: (row) => ({ yourDraft: sameDraft(draft, row.draft) ? null : draft }),
          event: (before, after) => {
            const [was, is] = [effectiveDraft(before), effectiveDraft(after)]
            return sameDraft(was, is) ? undefined : { kind: "edited", before: was, after: is }
          }
        })
      )

      const keep = Effect.fn("Suggestions.keep")((userId: UserId, by: Origin, id: SuggestionId) =>
        move(userId, by, id, { to: () => "kept", event: () => ({ kind: "kept" }) })
      )

      const skip = Effect.fn("Suggestions.skip")((
        userId: UserId,
        by: Origin,
        id: SuggestionId,
        reasons: ReadonlyArray<SkipReason>,
        note: string | undefined
      ) =>
        move(userId, by, id, {
          to: () => "skipped",
          changes: () => ({ scheduledAt: null }),
          event: () => ({ kind: "skipped", reasons, note: note ?? null })
        })
      )

      const restore = Effect.fn("Suggestions.restore")(function*(userId: UserId, by: Origin, id: SuggestionId) {
        const [skipped] = yield* db.select({ at: suggestionEvents.at }).from(suggestionEvents).where(and(
          eq(suggestionEvents.userId, userId),
          eq(suggestionEvents.suggestionId, id),
          eq(suggestionEvents.kind, "skipped")
        )).orderBy(desc(suggestionEvents.at)).limit(1).pipe(Effect.orDie)
        return yield* move<Conflict>(userId, by, id, {
          to: () => "proposed",
          allowed: (row) => row.status === "skipped",
          refuse: (_, now) =>
            skipped === undefined || restorable(skipped.at, now)
              ? undefined
              : new Conflict({ reason: "restoreWindowPassed" }),
          event: () => ({ kind: "restored" })
        })
      })

      const note = Effect.fn("Suggestions.note")(
        (userId: UserId, by: Origin, id: SuggestionId, text: string | null) =>
          move(userId, by, id, {
            to: (row) => row.status,
            allowed: () => true,
            changes: () => ({ lastNote: text }),
            event: () => ({ kind: "noted", text })
            // Allowed in every status, and the status and target stay: nothing can refuse it.
          }).pipe(Effect.catchTag("Conflict", Effect.die))
      )

      const withdraw = Effect.fn("Suggestions.withdraw")(
        function*(userId: UserId, by: Origin, id: SuggestionId, why: string) {
          if (by.kind === "owner") return yield* new Conflict({ reason: "statusNotAllowed" })
          return yield* move(userId, by, id, { to: () => "withdrawn", event: () => ({ kind: "withdrawn", why }) })
        }
      )

      const expire = Effect.fn("Suggestions.expire")(function*(userId: UserId) {
        const now = yield* DateTime.now
        const due = yield* db.select({ id: suggestions.id }).from(suggestions).where(and(
          eq(suggestions.userId, userId),
          inArray(suggestions.status, [...OpenStatus.literals]),
          lt(suggestions.expiresAt, now)
        )).pipe(Effect.orDie)
        for (const row of due) {
          yield* move(userId, EXPIRY, row.id, {
            to: () => "expired",
            event: () => ({ kind: "expired" })
          }).pipe(
            // Gone or moved meanwhile (posted, skipped): nothing to expire.
            Effect.catchTags({ NotFound: () => Effect.void, Conflict: () => Effect.void })
          )
        }
        return due.length
      })

      return Suggestions.of({
        ...reads,
        ...scheduling,
        create,
        update,
        edit,
        keep,
        skip,
        restore,
        note,
        withdraw,
        expire
      })
    })
  )
}
