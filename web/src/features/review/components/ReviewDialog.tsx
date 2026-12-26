/**
 * A saved excerpt and optional image previews, with an explicit approval before publication.
 * @stability unstable
 * @since 0.1.0
 */
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react/Hooks"
import type { MediaId } from "@envoyos/tide-domain/Ids"
import { type Approval, type ReviewId, type ReviewLink, reviewText } from "@envoyos/tide-domain/review/Review"
import { mediaOf } from "@envoyos/tide-domain/suggestions/Draft"
import { effectiveDraft } from "@envoyos/tide-domain/suggestions/Lifecycle"
import type { Suggestion } from "@envoyos/tide-domain/suggestions/Suggestion"
import { Button } from "@envoyos/tide-ui/button"
import { Checkbox } from "@envoyos/tide-ui/checkbox"
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@envoyos/tide-ui/dialog"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { toast } from "@envoyos/tide-ui/toast"
import * as Cause from "effect/Cause"
import * as DateTime from "effect/DateTime"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useEffect, useMemo, useRef, useState } from "react"

import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import { publishReviewAtom, reviewImageAtom, reviewsAtom, revokeReviewAtom } from "../atoms/reviews.ts"
import { isRefusal, reviewProblem } from "../model/problems.ts"

type Props = {
  readonly suggestion: Suggestion
  readonly onOpenChange: (open: boolean) => void
}

const UNCONFIRMED = "Tide didn’t confirm the link. If it’s in the list, revoke it and share again."

// Starting the chain first also catches a page without `navigator.clipboard`.
const copyText = (text: string) => Promise.resolve().then(() => navigator.clipboard.writeText(text))

// The dialog closed while its link was being made: the owner still hears of it, once.
const announce = (exit: Exit.Exit<typeof ReviewLink.Type, unknown>): void => {
  if (Exit.isSuccess(exit)) {
    const { url } = exit.value

    toast.success({
      title: "Review link created",
      description: "Copy it now. Tide won’t show it again.",
      duration: Infinity,
      action: {
        label: "Copy link",
        onAction: () =>
          void copyText(url).then(
            () => toast.success("Review link copied"),
            () =>
              toast.error({ title: "Couldn’t copy the link", description: "Revoke it, then share the draft again." })
          )
      }
    })
    return
  }

  // The session ended with the request, so its screens are gone too.
  if (Cause.hasInterruptsOnly(exit.cause)) return

  const error = Cause.squash(exit.cause)
  toast.error({
    title: "Couldn’t share the draft",
    description: isRefusal(error) ? reviewProblem(error) : "Open Share for review to check whether a link was made."
  })
}

/** @internal */
export function ReviewDialog({ suggestion, onOpenChange }: Props) {
  const format = useFormat()
  const until = (expiresAt: DateTime.Utc) => format.dateTime(DateTime.toEpochMillis(expiresAt))

  const draft = effectiveDraft(suggestion)
  const text = reviewText(draft)
  const media = [...new Set(mediaOf(draft))]

  const [content, setContent] = useState(text)
  const [images, setImages] = useState<typeof Approval.Type.images>([])
  const [comments, setComments] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [working, setWorking] = useState(false)
  const [failure, setFailure] = useState<string>()
  const [link, setLink] = useState<typeof ReviewLink.Type>()
  const [copied, setCopied] = useState(false)

  const inventoryAtom = useMemo(() => reviewsAtom(suggestion.id), [suggestion.id])
  const listed = useAtomValue(inventoryAtom)
  const readAgain = useAtomRefresh(inventoryAtom)
  const prepare = useAtomSet(reviewImageAtom, { mode: "promiseExit" })
  const preparing = useAtomValue(reviewImageAtom).waiting
  const publishOnce = useIsolatedWrite(publishReviewAtom)
  const revokeOnce = useIsolatedWrite(revokeReviewAtom)

  const inventory = AsyncResult.getOrElse(listed, () => undefined)
  const busy = working || preparing || listed.waiting
  const problem = failure ??
    (AsyncResult.isFailure(listed) && !listed.waiting ? reviewProblem(Cause.squash(listed.cause)) : undefined)

  const open = useRef(true)
  useEffect(() => {
    open.current = true

    return () => {
      open.current = false
    }
  }, [])

  const refresh = () => {
    setFailure(undefined)
    readAgain()
  }

  const select = (id: MediaId, chosen: boolean) => {
    if (!chosen) {
      setImages(images.filter((image) => image.id !== id))
      return
    }

    setFailure(undefined)
    void prepare({ suggestion: suggestion.id, media: id }).then((exit) => {
      if (Exit.isSuccess(exit)) setImages([...images, { id, jpeg: exit.value }])
      else if (!Cause.hasInterruptsOnly(exit.cause)) setFailure(reviewProblem(Cause.squash(exit.cause)))
    })
  }

  const publish = () => {
    setWorking(true)
    setFailure(undefined)
    void publishOnce({ suggestion: suggestion.id, approval: { approved: true, comments, content, images } }).then(
      (exit) => {
        if (!open.current) return announce(exit)

        setWorking(false)
        if (Exit.isSuccess(exit)) {
          setLink(exit.value)
          setCopied(false)
          setConfirm(false)
          return
        }

        const error = Cause.squash(exit.cause)
        if (isRefusal(error)) return setFailure(reviewProblem(error))

        // The link may exist with its URL lost. Asking again blindly could make a second one.
        setConfirm(false)
        setFailure(UNCONFIRMED)
        readAgain()
      }
    )
  }

  const revoke = (id: ReviewId, share: string) => {
    setWorking(true)
    setFailure(undefined)
    void revokeOnce({ suggestion: suggestion.id, id, share }).then((exit) => {
      setWorking(false)
      if (Exit.isSuccess(exit)) return

      setFailure(reviewProblem(Cause.squash(exit.cause)))
      readAgain()
    })
  }

  const copy = (url: string) =>
    void copyText(url).then(() => setCopied(true), () => setFailure("Select and copy the link above."))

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
                          src={"/tide/reviews/" + suggestion.id + "/images/" + id}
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
                    onClick={() => revoke(item.id, item.share)}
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
            <Button onClick={() => copy(link.url)}>{copied ? "Copied" : "Copy link"}</Button> :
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
