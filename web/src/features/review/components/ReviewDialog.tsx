/**
 * A saved excerpt and optional image previews, with an explicit approval before publication.
 * @stability unstable
 * @since 0.1.0
 */
import type { MediaId } from "@envoyos/tide-domain/Ids"
import { type Approval, type Inventory, type ReviewLink, reviewText } from "@envoyos/tide-domain/review/Review"
import { mediaOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { Button } from "@envoyos/tide-ui/button"
import { Checkbox } from "@envoyos/tide-ui/checkbox"
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@envoyos/tide-ui/dialog"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { DateTime, Effect } from "effect"
import { useCallback, useEffect, useMemo, useState } from "react"

import { reviews } from "../api/reviews.ts"

type Props = {
  readonly suggestion: Suggestion
  readonly csrf: string
  readonly onOpenChange: (open: boolean) => void
}

/** @internal */
export function ReviewDialog({ suggestion, csrf, onOpenChange }: Props) {
  const api = useMemo(() => reviews(suggestion.id, csrf), [suggestion.id, csrf])
  const format = useFormat()
  const until = (expiresAt: DateTime.Utc) => format.dateTime(DateTime.toEpochMillis(expiresAt))

  const draft = effectiveDraft(suggestion)
  const text = reviewText(draft)
  const media = [...new Set(mediaOf(draft))]

  const [content, setContent] = useState(text)
  const [images, setImages] = useState<typeof Approval.Type.images>([])
  const [comments, setComments] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [inventory, setInventory] = useState<typeof Inventory.Type>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [link, setLink] = useState<typeof ReviewLink.Type>()
  const [copied, setCopied] = useState(false)

  const execute = useCallback(<A,>(operation: Effect.Effect<A, string>, success: (value: A) => void) => {
    setBusy(true)
    setProblem(undefined)
    return Effect.runFork(operation.pipe(
      Effect.match({ onSuccess: success, onFailure: setProblem }),
      Effect.ensuring(Effect.sync(() => setBusy(false)))
    ))
  }, [])
  const refresh = useCallback(() => execute(api.list, setInventory), [api, execute])

  useEffect(() => {
    const request = refresh()
    return () => request.interruptUnsafe()
  }, [refresh])

  const select = (id: MediaId, chosen: boolean) => {
    if (!chosen) {
      setImages(images.filter((image) => image.id !== id))
      return
    }

    execute(api.image(id), (jpeg) => setImages([...images, { id, jpeg }]))
  }

  const publish = () => execute(api.publish({ approved: true, comments, content, images }), (created) => {
    setLink(created)
    setCopied(false)
    setConfirm(false)
    setInventory(undefined)
  })
  const copy = () =>
    execute(
      Effect.tryPromise({
        try: () => navigator.clipboard.writeText(link!.url),
        catch: () => "Select and copy the link above."
      }),
      () => setCopied(true)
    )

  const valid = (content.trim() !== "" || images.length > 0) && content.length <= 100000 && text.includes(content) &&
    images.every((image) => media.includes(image.id))
  const full = inventory?.remaining === 0

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:w-[520px]" morph={false}>
        <DialogHeader>
          <DialogTitle>
            {link ? "Review link created" : confirm ? "Approve this preview" : "Share for review"}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4 text-[15px]">
          {link && (
            <>
              <p>Copy this link before closing. Tide won’t show it again. It expires {until(link.expiresAt)}.</p>
              <input
                readOnly
                aria-label="Review link"
                value={link.url}
                onFocus={(event) => event.target.select()}
                className="w-full rounded-xl border border-line bg-bg-2 p-3 text-fg"
              />
              <a href={link.url} target="_blank" rel="noreferrer" className="text-accent-700 underline">Open review</a>
            </>
          )}
          {!link && inventory?.enabled && !full && (
            <>
              {confirm ?
                <div className="whitespace-pre-wrap wrap-anywhere rounded-xl bg-bg-2 p-3">{content}</div> :
                (
                  <label className="flex flex-col gap-1">
                    Draft text
                    <span className="text-[13px] text-fg-muted">
                      Keep the full text or trim it to a single excerpt.
                    </span>
                    <Textarea
                      value={content}
                      onChange={(event) => setContent(event.target.value)}
                      className="min-h-28 max-h-56"
                    />
                  </label>
                )}
              {!confirm && media.length > 0 && (
                <fieldset className="flex flex-wrap gap-3">
                  <legend className="mb-2">Include up to four still images</legend>
                  {media.map((id, index) => {
                    const checked = images.some((image) => image.id === id)
                    return (
                      <label key={id} className="flex items-center gap-2">
                        <Checkbox
                          checked={checked}
                          disabled={busy || (!checked && images.length >= 4)}
                          onCheckedChange={(value) => select(id, value === true)}
                        />
                        <img
                          alt={"Attachment " + (index + 1)}
                          loading="lazy"
                          src={"/reviews/" + suggestion.id + "/images/" + id}
                          className="size-14 rounded-lg object-cover"
                        />
                      </label>
                    )
                  })}
                </fieldset>
              )}
              {images.map(({ id, jpeg }, index) => (
                <img
                  key={id}
                  alt={"Review image " + (index + 1)}
                  src={"data:image/jpeg;base64," + jpeg}
                  className="max-h-56 rounded-lg object-contain"
                />
              ))}
              {confirm ?
                (
                  <p>
                    Anyone with the link can {comments ? "view and comment on" : "view"}{" "}
                    this copy. Later edits stay private. The link expires in 24 hours or when the draft expires,
                    whichever comes first.
                  </p>
                ) :
                (
                  <label className="flex items-center gap-2">
                    <Checkbox checked={comments} onCheckedChange={(value) => setComments(value === true)} />Allow
                    comments
                  </label>
                )}
              {!valid && <p role="alert">Select saved draft text up to 100,000 characters or attach an image.</p>}
            </>
          )}
          {!link && !confirm && (
            <>
              {inventory && !inventory.enabled && (
                <p>Draft reviews are off. Enable them on the Tide server and grant document sharing in Console.</p>
              )}
              {full && (
                <p>
                  This draft has five approved copies. Revoke a link here or wait for a copy to expire within 24 hours.
                  Links revoked in Console count until expiry.
                </p>
              )}
              {inventory?.reviews.map((item) => (
                <div key={item.share} className="flex flex-col items-start gap-2 border-t border-line pt-3">
                  <p className="wrap-anywhere">{item.excerpt}{item.images > 0 && ` (${item.images} attached)`}</p>
                  <p className="text-[13px] text-fg-muted">
                    {item.canComment ? "Comments allowed." : "View only."} Expires {until(item.expiresAt)}.
                  </p>
                  {item.comments.map((comment, index) => (
                    <blockquote key={index} className="whitespace-pre-wrap wrap-anywhere rounded-xl bg-bg-2 p-3">
                      {comment}
                    </blockquote>
                  ))}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      execute(
                        api.revoke(item.id, item.share),
                        () =>
                          setInventory({
                            ...inventory,
                            remaining: inventory.remaining + 1,
                            reviews: inventory.reviews.filter((row) => row.share !== item.share)
                          })
                      )}
                  >
                    Revoke link
                  </Button>
                </div>
              ))}
              <Button variant="ghost" size="sm" loading={busy} onClick={refresh}>Refresh links and comments</Button>
            </>
          )}
          {problem && <p role="alert">{problem}</p>}
        </DialogBody>
        <DialogFooter>
          {confirm ?
            <Button variant="secondary" disabled={busy} onClick={() => setConfirm(false)}>Back</Button> :
            <Button variant="secondary" onClick={() => onOpenChange(false)}>Close</Button>}
          {link ?
            <Button onClick={copy} disabled={busy}>{copied ? "Copied" : "Copy link"}</Button> :
            inventory?.enabled && !full && (
              <Button loading={busy} disabled={!valid || busy} onClick={confirm ? publish : () => setConfirm(true)}>
                {confirm ? "Approve and create link" : "Preview"}
              </Button>
            )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
