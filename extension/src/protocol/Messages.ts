/**
 * The messages between the extension's parts: the relay hands the background what a tab captured; the popup and the
 * options page ask for the status, an upload, to pair with a code, and to clear what is kept here; the overlay asks
 * for what it shows (`protocol/Overlay.ts`). The background decodes each message and answers with an {@link Answer}.
 *
 * Plain JSON rather than Effect RPC: the relay runs on every page of X and stays small by importing only types here.
 * @stability unstable
 * @since 0.0.1
 */
import * as Predicate from "effect/Predicate"
import * as Schema from "effect/Schema"
import type { PageRecord } from "../capture/PageRecord.ts"
import {
  type CheckAnswer,
  CheckRequest,
  type KeepAnswer,
  KeepRequest,
  OverlayRead,
  type ResumeAnswer,
  ResumeRequest,
  type View
} from "./Overlay.ts"
import type { PairOutcome, Status } from "./Status.ts"

const KINDS: ReadonlySet<unknown> = new Set(
  ["response", "nav", "seen", "ui", "unknown"] satisfies ReadonlyArray<
    PageRecord["kind"]
  >
)

// Only a record's kind is checked: Tide reads each record of a batch for itself, and keeps the ones it can't read.
const CapturedRecord = Schema.declare((record): record is PageRecord =>
  Predicate.isObject(record) && KINDS.has(record["kind"])
)

/**
 * Records a tab captured, with the handle of the X account signed in when the page showed it, and the id of the
 * account the page was opened as (`null` when the page couldn't tell).
 */
export const Captured = Schema.Struct({
  type: Schema.Literal("captured"),
  records: Schema.Array(CapturedRecord),
  viewerHandle: Schema.optional(Schema.String),
  pageViewerId: Schema.NullOr(Schema.String),
  /**
   * On records the background couldn't store the first time: when they were captured, and as which X account. Without
   * it the background reads both for itself.
   */
  delayed: Schema.optionalKey(Schema.Struct({ capturedAt: Schema.Int, viewerId: Schema.NullOr(Schema.String) }))
})

export type Captured = typeof Captured.Type

/** Asks the background for the status the popup shows. */
export const StatusRequest = Schema.Struct({ type: Schema.Literal("status") })

/** Asks the background to upload what is queued now, and to check the token again. */
export const SyncRequest = Schema.Struct({ type: Schema.Literal("sync") })

/** Pairs with tide at `serverUrl` with the code from its Settings, Devices; the token it gives is kept. */
export const PairRequest = Schema.Struct({
  type: Schema.Literal("pair"),
  serverUrl: Schema.String,
  /** As typed: any case, with or without the dash. */
  code: Schema.String
})

/** Removes every capture kept on this computer. */
export const ClearRequest = Schema.Struct({ type: Schema.Literal("clear") })

/** What the overlay and the relay may send, from a tab on X. */
export const TabMessage = Schema.Union([Captured, OverlayRead, ResumeRequest, CheckRequest, KeepRequest])

export type TabMessage = typeof TabMessage.Type

/** What the popup and the options page may send. */
export const PageMessage = Schema.Union([StatusRequest, SyncRequest, PairRequest, ClearRequest])

export type PageMessage = typeof PageMessage.Type

export type Message = TabMessage | PageMessage

/** What the background answers each message with, when it could. */
export interface Answers {
  readonly askHistory: ResumeAnswer
  readonly overlayRead: View | null
  readonly askCheck: CheckAnswer
  readonly keepAngle: KeepAnswer
  readonly captured: null
  readonly status: Status
  readonly sync: Status
  readonly pair: PairOutcome
  readonly clear: Status
}

/**
 * Why the background could not do what a message asked: the browser's storage failed and nothing was changed
 * (`diskFull`, `unavailable`), the sender may not ask it (`refused`), it isn't a message this build knows (`invalid`),
 * or something else broke (`failed`).
 */
export type FailureReason = "diskFull" | "unavailable" | "refused" | "invalid" | "failed"

/** The background's answer to a message. */
export type Answer<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly reason: FailureReason }
