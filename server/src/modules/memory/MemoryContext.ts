import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { progressOf } from "@envoyos/tide-domain/cadence/Cadence"
import type { NotFound } from "@envoyos/tide-domain/Errors"
import { type AccountId, type UserId, XPostId, type XUserId } from "@envoyos/tide-domain/Ids"
import { type AccountBrief, briefOf, type Cadence } from "@envoyos/tide-domain/memory/Brief"
import { type BriefLine, type ContextDocument, contextOf, type ContextWorld } from "@envoyos/tide-domain/memory/Context"
import { textOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft, OpenStatus } from "@envoyos/tide-domain/suggestions/Lifecycle"
import { dayOf, zonedOf } from "@envoyos/tide-domain/time/LocalClock"
import { unescapeText } from "@envoyos/tide-domain/x/XPost"
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm"
import * as Context from "effect/Context"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Schema from "effect/Schema"
import { Database } from "../../platform/db/Database.ts"
import { AccountOverviews } from "../accounts/AccountOverviews.ts"
import { Accounts } from "../accounts/Accounts.ts"
import { cycles } from "../cycles/tables.ts"
import { people } from "../people/tables.ts"
import { posts } from "../posts/tables.ts"
import { Progress } from "../results/Progress.ts"
import { Results } from "../results/Results.ts"
import { UserSettings } from "../settings/UserSettings.ts"
import { SuggestionFeedback } from "../suggestions/SuggestionFeedback.ts"
import { suggestionEvents, suggestions } from "../suggestions/tables.ts"
import { type Row, toEntry } from "./MemoryRows.ts"
import { memory } from "./tables.ts"

// Evidence ids are free text an agent wrote; only a valid X id can name a stored post.
const isXPostId = Schema.is(XPostId)

const MAX_PEOPLE = 8
const MAX_REWRITES = 3
// Those chosen are the owner's to add; what tide picks by itself only fills in where there are few.
const MAX_EXAMPLES = 25
const FILLED_EXAMPLES = 5
const EXAMPLE_DAYS = 60
const FEEDBACK_SKIPS = 5
const FEEDBACK_EDITS = 3

/**
 * How much memory one Ask request carries, in UTF-8 bytes. Core refuses a request whose bytes and answer pass the
 * model's window, 96,000 tokens unless the owner raised it, and the tools and the conversation need most of it.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ASK_CONTEXT_BYTES = 32_000

const numbers = new Intl.NumberFormat("en-US")

const briefLines = (brief: AccountBrief): Array<BriefLine> =>
  (["focus", "audience", "voice", "pillars", "avoid"] as const).flatMap((field): Array<BriefLine> => {
    const value = brief[field]
    const text = typeof value === "string" ? value : value?.join(", ") ?? ""
    return text === "" ? [] : [{ field, text }]
  })

const personLine = (row: Row): string => {
  const data = row.data
  if (data?._tag === "circle") return `Circle: ${data.name}`
  if (data?._tag === "reply") return `Reply: ${data.rule}`
  return row.text
}

/**
 * The context agents read: memory for the user, an account, the people and posts asked about, written as one
 * markdown document (`contextOf`).
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class MemoryContext extends Context.Service<MemoryContext, {
  readonly context: (userId: UserId, query: {
    readonly account?: AccountId | undefined
    readonly people?: ReadonlyArray<XUserId> | undefined
    readonly posts?: ReadonlyArray<XPostId> | undefined
    /** The longest document in UTF-8 bytes. Without it each section fills its whole budget. */
    readonly maxBytes?: number | undefined
  }) => Effect.Effect<ContextDocument, NotFound>
}>()("@envoyos/tide-server/MemoryContext") {
  static readonly layer = Layer.effect(
    MemoryContext,
    Effect.gen(function*() {
      const db = yield* Database
      const accounts = yield* Accounts
      const overviews = yield* AccountOverviews
      const settings = yield* UserSettings
      const feedback = yield* SuggestionFeedback
      const results = yield* Results
      const progress = yield* Progress

      const goalOf = Effect.fnUntraced(function*(userId: UserId, account: Account, brief: AccountBrief) {
        if (brief.goal === null) return null
        const overview = (yield* overviews.list(userId)).find((candidate) => candidate.account.id === account.id)
        return {
          followers: brief.goal.followers,
          by: DateTime.formatIsoDateUtc(brief.goal.by),
          now: overview?.followers ?? null
        }
      })

      // The cadence and how far today got, on the owner's clock.
      const cadenceOf = Effect.fnUntraced(function*(userId: UserId, account: Account, target: Cadence | null) {
        if (target === null) return null
        const { _tag: _, ...cadence } = target
        return { target, progress: progressOf(cadence, yield* progress.done(userId, account)) }
      })

      const lastCycle = Effect.fnUntraced(function*(userId: UserId) {
        const [row] = yield* db.select().from(cycles).where(and(
          eq(cycles.userId, userId),
          eq(cycles.status, "finished")
        )).orderBy(desc(cycles.startedAt)).limit(1)
        return row
      })

      const feedbackOf = Effect.fnUntraced(function*(userId: UserId, account: Account, since: DateTime.Utc) {
        const grouped = yield* feedback.feedback(userId, { since, account: account.id }).pipe(Effect.orDie)
        // The owner's latest rewrites of the agents' drafts, however long ago.
        const edits = yield* db.select({ data: suggestionEvents.data }).from(suggestionEvents).innerJoin(
          suggestions,
          and(eq(suggestions.userId, suggestionEvents.userId), eq(suggestions.id, suggestionEvents.suggestionId))
        ).where(and(
          eq(suggestionEvents.userId, userId),
          eq(suggestionEvents.kind, "edited"),
          eq(suggestions.accountId, account.id),
          sql`${suggestions.origin}->>'kind' <> 'owner'`
        )).orderBy(desc(suggestionEvents.at)).limit(MAX_REWRITES).pipe(Effect.orDie)
        const counts = Object.fromEntries(Object.entries(grouped.counts).filter(([, n]) => n > 0))

        return {
          rewrites: edits.flatMap(({ data }) =>
            data.kind === "edited" ? [{ before: textOf(data.before), after: textOf(data.after) }] : []
          ),
          feedback: Object.keys(counts).length === 0 ? null : {
            counts,
            skips: grouped.skips.slice(0, FEEDBACK_SKIPS).map((skip) => ({
              kind: skip.kind,
              text: textOf(skip.draft),
              reasons: skip.reasons,
              note: skip.note
            })),
            edits: grouped.edits.slice(0, FEEDBACK_EDITS).map((edit) => ({
              before: textOf(edit.before),
              after: textOf(edit.after)
            })),
            notes: grouped.notes.map((note) => note.text)
          }
        }
      })

      // After the examples the owner or agent chose: the account's posted suggestions that beat its median the most,
      // then its own most-seen posts of the last 60 days.
      const examplePostsOf = Effect.fnUntraced(
        function*(userId: UserId, account: Account, rows: ReadonlyArray<Row>, asked: ReadonlyArray<XPostId>) {
          const chosen = rows.filter((row) =>
            row.kind === "example" || (row.scope === "post" && row.postId !== null && asked.includes(row.postId))
          ).toSorted((a, b) =>
            DateTime.toEpochMillis(b.createdAt) - DateTime.toEpochMillis(a.createdAt) || (a.id < b.id ? -1 : 1)
          ).slice(0, MAX_EXAMPLES)
          const ids = chosen.flatMap((row) =>
            row.postId !== null
              ? [row.postId]
              : row.evidence.flatMap((item) => item.type === "post" && isXPostId(item.id) ? [item.id] : [])
          )
          const texts = ids.length === 0 ? [] : yield* db.select({ id: posts.xPostId, text: posts.text }).from(posts)
            .where(and(eq(posts.userId, userId), inArray(posts.xPostId, ids)))
          const byId = new Map(texts.map((row) => [row.id, row.text]))
          const examples = chosen.flatMap((row) => {
            const id = row.postId ?? row.evidence.find((item) => item.type === "post")?.id
            // It names no post: its text is the example itself.
            if (id === undefined) return [{ text: row.text, why: "saved as an example of the voice" }]
            const text = isXPostId(id) ? byId.get(id) : undefined
            return text === undefined ? [] : [{ text, why: row.text }]
          })

          const measured = yield* db.select().from(suggestions).where(and(
            eq(suggestions.userId, userId),
            eq(suggestions.accountId, account.id),
            eq(suggestions.status, "posted"),
            sql`(${suggestions.outcome}->>'final')::boolean`
          ))
          const beat = measured.flatMap((row) => {
            const relative = row.outcome?.relative?.impressions
            return relative == null ? [] : [{ text: textOf(effectiveDraft(row)), relative }]
          }).toSorted((a, b) => b.relative - a.relative).map((item) => ({
            text: item.text,
            why: `${item.relative}× the median reach`
          }))

          const since = DateTime.subtractDuration(yield* DateTime.now, Duration.days(EXAMPLE_DAYS))
          const page = yield* results.posts(userId, { account: account.id, since }).pipe(Effect.orDie)
          // Originals only (a reply's text is half a conversation), as people read them.
          const seen = page.items.filter(({ card }) => card.post.replyTo === null && card.post.repostOf === null).map((
            { card }
          ) => ({
            text: unescapeText(
              [...card.post.text].slice(card.post.displayRange[0], card.post.displayRange[1]).join("")
            ),
            views: card.post.counts.views ?? 0
          }))
            .filter((item) => item.views > 0 && ![...examples, ...beat].some((example) => example.text === item.text))
            .sort((a, b) => b.views - a.views)
            .map((item) => ({ text: item.text, why: `seen by ${numbers.format(item.views)}` }))
          return [...examples, ...[...beat, ...seen].slice(0, Math.max(0, FILLED_EXAMPLES - examples.length))]
        }
      )

      const peopleOf = Effect.fnUntraced(function*(
        userId: UserId,
        account: Account | null,
        rows: ReadonlyArray<Row>,
        asked: ReadonlyArray<XUserId> | undefined
      ) {
        const ids = asked ?? (account === null ? [] : (yield* db.selectDistinct({ id: posts.authorXUserId }).from(
          suggestions
        ).innerJoin(posts, and(eq(posts.userId, suggestions.userId), eq(posts.xPostId, suggestions.targetPostId)))
          .where(
            and(
              eq(suggestions.userId, userId),
              eq(suggestions.accountId, account.id),
              inArray(suggestions.status, [...OpenStatus.literals]),
              inArray(suggestions.kind, ["reply", "mentionReply", "quote"])
            )
          ).limit(MAX_PEOPLE)).map((row) => row.id))
        if (ids.length === 0) return []

        const profiles = yield* db.select({ id: people.xUserId, handle: people.handle, profile: people.profile }).from(
          people
        ).where(and(eq(people.userId, userId), inArray(people.xUserId, [...ids])))

        return ids.flatMap((id) => {
          const lines = rows.filter((row) =>
            row.scope === "person" && row.xUserId === id && (row.accountId === null || row.accountId === account?.id)
          ).map(personLine)
          if (lines.length === 0) return []
          const profile = profiles.find((row) => row.id === id)
          return [{ handle: profile?.handle ?? id, name: profile?.profile.name ?? "not captured yet", lines }]
        })
      })

      const context = Effect.fn("MemoryContext.context")(function*(userId: UserId, query: {
        readonly account?: AccountId | undefined
        readonly people?: ReadonlyArray<XUserId> | undefined
        readonly posts?: ReadonlyArray<XPostId> | undefined
        readonly maxBytes?: number | undefined
      }) {
        const account = query.account === undefined ? null : yield* accounts.get(userId, query.account)
        const { timeZone } = yield* settings.get(userId)
        const now = zonedOf(yield* DateTime.now, timeZone)

        const open = yield* db.select().from(memory).where(and(
          eq(memory.userId, userId),
          ne(memory.status, "retired")
        )).pipe(Effect.orDie)
        const forAccount = (row: Row) => row.accountId === null || row.accountId === account?.id
        const active = open.filter((row) => row.status === "active" && forAccount(row))
        const brief = briefOf(active)
        const cycle = yield* lastCycle(userId).pipe(Effect.orDie)
        const since = cycle?.startedAt ?? DateTime.subtractDuration(DateTime.toUtc(now), Duration.days(7))
        const loop = account === null ? { rewrites: [], feedback: null } : yield* feedbackOf(userId, account, since)

        const world: ContextWorld = {
          day: dayOf(now, timeZone),
          account: account === null ? null : { id: account.id, handle: account.handle },
          you: active.filter((row) => row.scope === "you" && (row.kind === "fact" || row.kind === "preference"))
            .map(toEntry),
          brief: account === null ? [] : briefLines(brief),
          facts: active.filter((row) => row.scope === "account" && row.kind === "fact").map(toEntry),
          goal: account === null ? null : yield* goalOf(userId, account, brief).pipe(Effect.orDie),
          cadence: account === null ? null : yield* cadenceOf(userId, account, brief.cadence),
          rules: active.filter((row) =>
            (row.kind === "lesson" && row.scope === "you") ||
            ((row.kind === "lesson" || row.kind === "preference") && row.scope === "account")
          ).map(toEntry),
          proposed: open.filter((row) => forAccount(row) && (row.status === "proposed" || row.retireProposal !== null))
            .map(toEntry),
          examples: {
            rewrites: loop.rewrites,
            posts: account === null ? [] : yield* examplePostsOf(userId, account, active, query.posts ?? []).pipe(
              Effect.orDie
            )
          },
          feedback: loop.feedback,
          people: yield* peopleOf(userId, account, active, query.people).pipe(Effect.orDie),
          ideas: active.filter((row) => row.kind === "idea").map(toEntry),
          lastCycle: cycle === undefined || cycle.summary === null || cycle.finishedAt === null ? null : {
            day: dayOf(cycle.finishedAt, timeZone),
            summary: cycle.summary
          }
        }
        const { maxBytes } = query
        return maxBytes === undefined
          ? contextOf(world)
          : contextOf(world, (text) => Buffer.byteLength(text) <= maxBytes)
      })

      return MemoryContext.of({ context })
    })
  )
}
