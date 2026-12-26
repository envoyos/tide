import { useCallback } from "react"

import type { Draft } from "@envoyos/tide-domain/suggestions/Draft"
import type { SuggestionKind } from "@envoyos/tide-domain/suggestions/Kinds"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../dialog.tsx"
import { cn } from "../../lib/cn.ts"
import { ArticleForm } from "./editor-article.tsx"
import type { FormProps, WithImages } from "./editor-frame.tsx"
import type { EditorImages } from "./editor-images.tsx"
import { ReplyForm } from "./editor-reply.tsx"
import { TextForm } from "./editor-text.tsx"
import { ThreadForm } from "./editor-thread.tsx"
import { VideoForm } from "./editor-video.tsx"
import { VisualForm } from "./editor-visual.tsx"
import type { Submit } from "./feedback-submit.tsx"

function Form({ draft, images, ...props }: Omit<FormProps<Draft>, "draft"> & WithImages & { readonly draft: Draft }) {
  switch (draft.kind) {
    case "reply":
    case "mentionReply":
      return <ReplyForm draft={draft} {...props} />
    case "post":
    case "quote":
      return <TextForm draft={draft} images={images} {...props} />
    case "thread":
      return <ThreadForm draft={draft} images={images} {...props} />
    case "article":
      return <ArticleForm draft={draft} {...props} />
    case "videoIdea":
      return <VideoForm draft={draft} {...props} />
    case "visual":
      return <VisualForm draft={draft} images={images} {...props} />
  }
}

const TITLES: Readonly<Record<SuggestionKind, string>> = {
  reply: "Edit the reply",
  mentionReply: "Edit the reply",
  quote: "Edit the quote",
  post: "Edit the post",
  thread: "Edit the thread",
  article: "Edit the article",
  videoIdea: "Edit the video idea",
  visual: "Edit the visual"
}

export { editsInline } from "./suggestion-row.tsx"

export interface SuggestionEditorProps {
  readonly kind: SuggestionKind
  /** The effective draft: the owner's version where there is one. */
  readonly draft: Draft
  /** The longest post the account can make (280 without Premium). */
  readonly limit: number
  /**
   * Saves the owner's version: every text trimmed, nothing required empty. On `false` or a rejection (`Submit`) the
   * edits stay for another try; on `true` the caller closes the editor.
   */
  readonly onSave: Submit<Draft>
  readonly onCancel: () => void
  /** `inline` for reply, mention reply, quote and post; `dialog` for thread, article, video idea and visual. */
  readonly presentation?: "inline" | "dialog"
  /** Adds and removes images on a post, a quote, a visual or a thread's posts; without it, images stay as they are. */
  readonly images?: EditorImages | undefined
  readonly className?: string
}

/**
 * The owner's own version of a suggestion, with the fields of its kind: a reply's angle and ready reply; a post's or
 * quote's text; a thread's 2 to 25 posts, an article's title and sections, a video idea's hook and beats (each list
 * added to, removed from and reordered, every item keeping its key as it moves); a visual's brief and caption. Texts
 * are counted against X's limit for the account; images are added and removed with `images`, else kept as they are.
 * Save keeps it beside the author's draft (the agent learns from the difference); ⌘↩ saves and Esc cancels. In place,
 * or in a dialog (a sheet on phones).
 */
export function SuggestionEditor(
  { kind, draft, limit, onSave, onCancel, presentation = "inline", images, className }: SuggestionEditorProps
) {
  const form = <Form draft={draft} limit={limit} images={images} onSave={onSave} onCancel={onCancel} />
  const close = useCallback((open: boolean) => {
    if (!open) onCancel()
  }, [onCancel])

  if (presentation === "inline") {
    return (
      <div
        data-slot="suggestion-editor"
        className={cn("min-w-0", className)}
      >
        {form}
      </div>
    )
  }
  return (
    <Dialog open onOpenChange={close}>
      <DialogContent className="w-[min(640px,calc(100%-2rem))]">
        <DialogHeader className="items-start px-6 pt-6 pb-2 text-start">
          <DialogTitle>{TITLES[kind]}</DialogTitle>
          <DialogDescription className="text-[14px] leading-5">
            Your version is kept beside your agent's.
          </DialogDescription>
        </DialogHeader>
        <div data-slot="suggestion-editor" className={cn("min-h-0 overflow-y-auto px-6 pt-2 pb-6", className)}>
          {form}
        </div>
      </DialogContent>
    </Dialog>
  )
}
