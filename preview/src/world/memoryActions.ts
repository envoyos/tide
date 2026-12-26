/**
 * What the owner does to memory in the app, as the server does it: an entry written, edited, accepted, rejected,
 * retired or restored, by the domain's own rules (who may make what active, one active entry per single-valued field).
 * Actions, so a reload keeps them; each tells the app memory changed.
 * @stability unstable
 * @since 0.0.1
 */
import { LiveEvent } from "@envoyos/tide-domain/events/LiveEvent"
import type { MemoryEventId, MemoryId } from "@envoyos/tide-domain/Ids"
import { MemoryEvent, type MemoryEventData } from "@envoyos/tide-domain/memory/Events"
import {
  isSingleValued,
  MemoryChanges,
  MemoryEntry,
  MemoryInput,
  type MemoryStatus
} from "@envoyos/tide-domain/memory/Memory"
import { statusOnArrival } from "@envoyos/tide-domain/memory/Promotion"
import type { Origin } from "@envoyos/tide-domain/Origin"
import * as DateTime from "effect/DateTime"
import * as Schema from "effect/Schema"

import { actionTime, defineAction } from "../store.ts"
import { previewId } from "./ids.ts"
import { nextNumber } from "./sequence.ts"
import type { World } from "./World.ts"

const OWNER: Origin = { kind: "owner" }
const CHANGED = [LiveEvent.cases.Changed.make({ change: "memory.changed" })]

type Remembered = World["memory"][number]

/**
 * Encodes a memory entry's input as JSON, as a saved action carries it.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const encodeMemoryInput = Schema.encodeSync(Schema.fromJsonString(MemoryInput))
const decodeMemoryInput = Schema.decodeSync(Schema.fromJsonString(MemoryInput))

/**
 * Encodes a memory entry's changes as JSON, as a saved action carries them.
 * @stability unstable
 * @category schemas
 * @since 0.0.1
 */
export const encodeMemoryChanges = Schema.encodeSync(Schema.fromJsonString(MemoryChanges))
const decodeMemoryChanges = Schema.decodeSync(Schema.fromJsonString(MemoryChanges))

const eventOf = (world: World, memoryId: MemoryId, at: DateTime.Utc, data: MemoryEventData) =>
  new MemoryEvent({ id: previewId("mevent", nextNumber(world)) as MemoryEventId, memoryId, at, by: OWNER, data })

const change = (world: World, record: Remembered, fields: Partial<MemoryEntry>, data: MemoryEventData, at: number) => {
  const madeAt = DateTime.makeUnsafe(at)

  record.entry = new MemoryEntry({ ...record.entry, ...fields, updatedAt: madeAt })
  record.events.push(eventOf(world, record.entry.id, madeAt, data))
}

// Before `entry` becomes active: the other active entry of its single-valued field and target, and the one it
// supersedes, retired as replaced.
const activate = (world: World, entry: MemoryEntry, at: number) => {
  for (const other of world.memory) {
    const sameTarget = isSingleValued(entry.field) && other.entry.field === entry.field &&
      other.entry.scope === entry.scope && other.entry.accountId === entry.accountId &&
      other.entry.xUserId === entry.xUserId

    if (other.entry.id === entry.id || other.entry.status !== "active") continue

    if (sameTarget || other.entry.id === entry.supersedes) {
      change(world, other, { status: "retired" }, { kind: "retired", why: "replaced", supersededBy: entry.id }, at)
    }
  }
}

// Changes the entry with `id` at `at`, when the world has it, and tells the app.
const withEntry = (world: World, id: unknown, apply: (record: Remembered) => void) => {
  const record = world.memory.find(({ entry }) => entry.id === id)
  if (record === undefined) return []

  apply(record)

  return CHANGED
}

/**
 * The owner wrote an entry (`input` encoded), at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const createMemory = defineAction("createMemory", (world, encoded, at) => {
  const input = decodeMemoryInput(String(encoded))
  const madeAt = DateTime.makeUnsafe(actionTime(at))
  const status: MemoryStatus = statusOnArrival("owner", input.kind, input.source, 1)

  const entry = new MemoryEntry({
    id: previewId("memory", nextNumber(world)) as MemoryId,
    scope: input.scope,
    accountId: input.account ?? null,
    xUserId: input.person ?? null,
    postId: input.post ?? null,
    kind: input.kind,
    field: input.field ?? null,
    text: input.text,
    data: input.data ?? null,
    status,
    source: input.source,
    evidence: [
      ...(input.evidence ?? []),
      ...(input.quote === undefined ? [] : [{ type: "message" as const, quote: input.quote }])
    ],
    confidence: input.confidence ?? null,
    seenCount: 1,
    author: OWNER,
    supersedes: input.supersedes ?? null,
    retireProposal: null,
    expiresAt: input.expiresAt ?? null,
    createdAt: madeAt,
    updatedAt: madeAt,
    decidedAt: madeAt
  })

  activate(world, entry, madeAt.epochMilliseconds)
  world.memory.unshift({ entry, events: [eventOf(world, entry.id, madeAt, { kind: "created", status })] })

  return CHANGED
})

/**
 * The owner edited an entry (`changes` encoded), at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const editMemory = defineAction("editMemory", (world, id, encoded, at) =>
  withEntry(world, id, (record) => {
    const changes = decodeMemoryChanges(String(encoded))
    const { entry } = record
    const after = { text: changes.text ?? entry.text, data: changes.data ?? entry.data }

    change(
      world,
      record,
      { ...after, ...(changes.expiresAt === undefined ? {} : { expiresAt: changes.expiresAt }) },
      { kind: "edited", before: { text: entry.text, data: entry.data }, after },
      actionTime(at)
    )
  }))

/**
 * The owner accepted a proposed entry, or a proposal to retire an active one, at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const acceptMemory = defineAction("acceptMemory", (world, id, at) =>
  withEntry(world, id, (record) => {
    const now = actionTime(at)

    if (record.entry.status === "proposed") {
      activate(world, record.entry, now)
      return change(world, record, { status: "active" }, { kind: "promoted" }, now)
    }

    const proposal = record.entry.retireProposal
    if (proposal === null) return

    change(
      world,
      record,
      { status: "retired", retireProposal: null },
      { kind: "retired", why: proposal.why, supersededBy: null },
      now
    )
  }))

/**
 * The owner rejected a proposed entry, or a proposal to retire an active one, at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const rejectMemory = defineAction("rejectMemory", (world, id, why, at) =>
  withEntry(world, id, (record) => {
    const event = { kind: "rejected", why: why === null ? null : String(why) } as const
    const fields = record.entry.status === "proposed" ? { status: "retired" as const } : { retireProposal: null }

    change(world, record, fields, event, actionTime(at))
  }))

/**
 * The owner retired an entry, at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const retireMemory = defineAction(
  "retireMemory",
  (world, id, why, at) =>
    withEntry(world, id, (record) =>
      change(
        world,
        record,
        { status: "retired", retireProposal: null },
        { kind: "retired", why: why === null ? null : String(why), supersededBy: null },
        actionTime(at)
      ))
)

/**
 * The owner made a retired entry active again, at `at`.
 * @stability unstable
 * @category actions
 * @since 0.0.1
 */
export const restoreMemory = defineAction("restoreMemory", (world, id, at) =>
  withEntry(world, id, (record) => {
    const now = actionTime(at)

    activate(world, record.entry, now)
    change(world, record, { status: "active" }, { kind: "restored" }, now)
  }))
