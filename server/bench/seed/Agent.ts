// Each day of the agent's loop: two cycles, their suggestions and events, the reply windows, and the messages sent.
import { CycleId, SuggestionEventId, SuggestionId } from "@envoyos/tide-domain/Ids"
import type { Draft } from "@envoyos/tide-domain/suggestions/Draft"
import type { XPost } from "@envoyos/tide-domain/x/XPost"
import { Effect } from "effect"
import { typeid } from "typeid-js"
import { cycles } from "../../src/modules/cycles/tables.ts"
import { notificationLog } from "../../src/modules/notifications/tables.ts"
import { suggestionEvents, suggestions } from "../../src/modules/suggestions/tables.ts"
import { replyWindows } from "../../src/modules/windows/tables.ts"
import {
  at,
  DAY,
  dayOf,
  DEVICE,
  type Generator,
  HOUR,
  type Insert,
  insert,
  type Owner,
  type SeedDay,
  VOLUME
} from "./Generator.ts"
import type { DayPosts } from "./Posts.ts"

export const seedAgent = Effect.fnUntraced(
  function*(owner: Owner, gen: Generator, day: SeedDay, { served, own, toOwn }: DayPosts) {
    const { userId, accountId, end } = owner
    const runs = [9, 18].map((hour) => ({ id: CycleId.make(typeid("cycle").toString()), ms: day.start + hour * HOUR }))
    yield* insert(
      cycles,
      runs.map(({ id, ms }) => ({
        userId,
        id,
        trigger: "automation" as const,
        client: "bench 1.0",
        deviceId: DEVICE,
        status: "finished" as const,
        since: at(ms - 12 * HOUR),
        startedAt: at(ms),
        finishedAt: at(ms + 10 * 60_000),
        summary: gen.words(20),
        counts: null
      }))
    )

    // Replies to 10 served posts, mention replies to 2 replies the account got, and 3 posts. Only the last two days'
    // are still open; older ones were posted, skipped or expired.
    const targets = new Set<XPost>()
    while (targets.size < 10) targets.add(gen.pick(served))
    const open = day.index >= VOLUME.days - 2
    const made: Array<Insert<typeof suggestions>> = []
    const events: Array<Insert<typeof suggestionEvents>> = []
    const event = (
      data: Insert<typeof suggestionEvents>["data"],
      rest: Omit<Insert<typeof suggestionEvents>, "id" | "userId" | "data" | "kind">
    ) =>
      events.push({ userId, id: SuggestionEventId.make(typeid("sevent").toString()), kind: data.kind, data, ...rest })
    ;[...targets, toOwn[0]!, toOwn[1]!, ...own.slice(0, 3)].forEach((target, n) => {
      const cycle = runs[n % 2]!
      const kind = n < 10 ? "reply" as const : n < 12 ? "mentionReply" as const : "post" as const
      const draft: Draft = kind === "post"
        ? { kind, text: gen.words(20) }
        : { kind, angle: gen.words(8), text: gen.words(20) }
      const id = SuggestionId.make(typeid("suggestion").toString())
      const roll = gen.next()
      const status = open
        ? gen.pick(["proposed", "kept", "scheduled"] as const)
        : roll < 0.3
        ? "posted" as const
        : roll < 0.7
        ? "skipped" as const
        : "expired" as const
      const origin = { kind: "cycle", deviceId: DEVICE, cycleId: cycle.id } as const
      made.push({
        userId,
        id,
        accountId,
        kind,
        status,
        draft,
        priority: "today",
        targetPostId: kind === "post" ? null : target.id,
        targetAuthorId: kind === "post" ? null : target.authorId,
        suggestedAt: at(cycle.ms),
        scheduledAt: status === "scheduled" ? at(end + 2 * HOUR) : null,
        expiresAt: at(cycle.ms + 2 * DAY),
        postedPostId: status === "posted" ? gen.pick(own).id : null,
        postedAt: status === "posted" ? at(cycle.ms + 3 * HOUR) : null,
        origin,
        cycleId: cycle.id,
        createdAt: at(cycle.ms),
        updatedAt: at(cycle.ms + HOUR)
      })
      event({ kind: "created", draft }, { suggestionId: id, at: at(cycle.ms), by: origin })
      if (status === "skipped") {
        event(
          { kind: "skipped", reasons: [], note: null },
          { suggestionId: id, at: at(cycle.ms + HOUR), by: { kind: "owner" } }
        )
      }
      if (status === "expired") {
        event(
          { kind: "expired" },
          { suggestionId: id, at: at(cycle.ms + 2 * DAY), by: { kind: "server", reason: "expired" } }
        )
      }
    })
    yield* insert(suggestions, made)
    yield* insert(suggestionEvents, events)

    // Windows opened on served posts; two of them pinged on Telegram, beside the morning brief.
    const windowed = new Set<XPost>()
    while (windowed.size < VOLUME.windowsPerDay) windowed.add(gen.pick(served))
    const seenAt = (post: XPost) => at(Math.min(end, post.createdAt.epochMilliseconds + HOUR))
    yield* insert(
      replyWindows,
      [...windowed].map((post, n) => ({
        userId,
        accountId,
        postId: post.id,
        authorId: post.authorId,
        seenAt: seenAt(post),
        decision: n < 2 ? "ping" as const : "skip" as const,
        pingedAt: n < 2 ? seenAt(post) : null
      }))
    )
    yield* insert(notificationLog, [
      {
        userId,
        key: `brief:${dayOf(day.start)}`,
        kind: "brief" as const,
        accountId,
        day: dayOf(day.start),
        chatId: "1",
        messageId: `${day.index}`,
        sentAt: at(day.start + 8 * HOUR)
      },
      ...[...windowed].slice(0, 2).map((post) => ({
        userId,
        key: `replyWindow:${post.id}`,
        kind: "replyWindow" as const,
        accountId,
        day: dayOf(day.start),
        chatId: "1",
        messageId: `${day.index}-${post.id}`,
        sentAt: seenAt(post)
      }))
    ])
  }
)
