/**
 * What tide's interface inside X asks the background, and what it answers: suggestions and people on the page, a check
 * of a draft, and a conversation about a post.
 * @stability unstable
 * @since 0.0.1
 */
import type { DraftNote } from "@envoyos/tide-domain/api/AskApi"
import { Angle, AngleId } from "@envoyos/tide-domain/ask/Angles"
import { AccountId, ConversationId, XPostId } from "@envoyos/tide-domain/Ids"
import type { OverlayAccount, OverlayPerson, OverlayPost } from "@envoyos/tide-domain/overlay/Overlay"
import * as Schema from "effect/Schema"

/** Asks what tide knows of posts and people on the page, and which accounts it has. */
export const OverlayRead = Schema.Struct({
  type: Schema.Literal("overlayRead"),
  postIds: Schema.Array(XPostId),
  handles: Schema.Array(Schema.String)
})

export type OverlayRead = typeof OverlayRead.Type

// Chrome serializes messages as JSON, so send only the fields the view needs and dates in milliseconds.
export interface View {
  readonly accounts: ReadonlyArray<OverlayAccount>
  readonly viewer: AccountId | null
  readonly posts: ReadonlyArray<
    Pick<OverlayPost, "postId" | "posted"> & {
      readonly open: Pick<NonNullable<OverlayPost["open"]>, "angle" | "accountId"> | null
    }
  >
  readonly people: ReadonlyArray<
    Pick<OverlayPerson, "circle" | "reply" | "handle"> & {
      readonly since: number | null
    }
  >
}

/** Asks for notes on a draft. */
export const CheckRequest = Schema.Struct({
  type: Schema.Literal("askCheck"),
  text: Schema.String,
  account: AccountId
})

export type CheckRequest = typeof CheckRequest.Type

/** Keeps an angle as a suggestion, as the person edited it when they did. */
export const KeepRequest = Schema.Struct({
  type: Schema.Literal("keepAngle"),
  conversationId: ConversationId,
  account: AccountId,
  angleId: AngleId,
  edited: Schema.NullOr(Angle)
})

export type KeepRequest = typeof KeepRequest.Type

export type CheckAnswer = { readonly notes: ReadonlyArray<DraftNote> } | { readonly problem: string }
export type KeepAnswer = { readonly kept: true } | { readonly problem: string }

/** The name of the port a question goes over; closing it stops the answer. */
export const ASK_PORT = "ask"

/** A question about a post, sent once over an `ASK_PORT` port. The answer comes back as {@link Reply} messages. */
export const Turn = Schema.Struct({
  account: AccountId,
  conversationId: Schema.NullOr(ConversationId),
  postId: XPostId,
  message: Schema.String
})

export type Turn = typeof Turn.Type

/** A piece of the answer to a {@link Turn}; `problem` and `done` end it. */
export type Reply =
  | { readonly type: "started"; readonly id: ConversationId }
  | { readonly type: "text"; readonly delta: string }
  | { readonly type: "angles"; readonly angles: ReadonlyArray<Angle> }
  | { readonly type: "problem"; readonly problem: string }
  | { readonly type: "done" }

export interface Exchange {
  readonly question: string
  readonly text: string
  readonly angles: ReadonlyArray<Angle>
  readonly id: string
}

/** Asks for the last conversation about a post. */
export const ResumeRequest = Schema.Struct({
  type: Schema.Literal("askHistory"),
  account: AccountId,
  postId: XPostId
})

export type ResumeRequest = typeof ResumeRequest.Type

export type ResumeAnswer = {
  readonly conversationId: ConversationId | null
  readonly turns: ReadonlyArray<Exchange>
  readonly post: { readonly handle: string | null; readonly text: string } | null
} | { readonly problem: string }
