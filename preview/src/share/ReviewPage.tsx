/**
 * The page a reviewer sees behind a share link, as Core serves it: the approved copy, its images and, when the owner
 * allowed them, the comments and a box to add one. Preview draws it over the app instead of opening a real host.
 * @stability unstable
 * @since 0.0.1
 */
import { Button } from "@envoyos/tide-ui/button"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { type FormEvent, useCallback, useEffect, useId, useState } from "react"

import { blobUrl } from "../blobs.ts"
import { usePreview } from "../panel/controls.tsx"
import { commentOnReview, reviewAt } from "../world/reviews.ts"

/**
 * Shows the review page behind share link `url` over the app, or a note when the link is no longer available. After a
 * reload only the draft's own images show.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ReviewPage({ url, onClose }: Readonly<{ url: string; onClose: () => void }>) {
  const store = usePreview()
  const format = useFormat()
  const review = reviewAt(store.world, url, Date.now())
  const [comment, setComment] = useState("")
  const links = useBlobLinks(review?.previews.length === 0 ? review.media : [])
  const title = useId()
  const field = useId()

  const send = useCallback((event: FormEvent) => {
    event.preventDefault()
    if (review === undefined || comment.trim() === "") return

    store.act(commentOnReview(review.id, review.share, comment.trim()))
    setComment("")
  }, [store, review, comment])

  // After a reload only the draft's own images are left to show.
  const images = review === undefined ?
    [] :
    review.previews.length > 0 ?
    review.previews.map((jpeg) => `data:image/jpeg;base64,${jpeg}`) :
    review.media.flatMap((id) => links[id] ?? [])

  return (
    <section
      aria-labelledby={title}
      className="fixed inset-0 z-[2147483002] overflow-y-auto bg-bg font-sans text-fg"
    >
      <div className="mx-auto flex max-w-[640px] flex-col gap-5 px-5 py-10">
        <header className="flex items-start justify-between gap-4">
          <div className="grid gap-1">
            <h1 id={title} className="text-[22px] font-semibold">Draft for review</h1>
            <p className="text-[13px] text-fg-muted">
              {review === undefined ?
                "Preview of the review page" :
                `Preview of the review page. The link expires ${format.dateTime(review.expiresAt)}.`}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>Back to Tide</Button>
        </header>
        {review === undefined ?
          <p>This link is no longer available.</p> :
          (
            <>
              {review.content === "" ?
                null :
                (
                  <div className="whitespace-pre-wrap wrap-anywhere rounded-xl bg-bg-2 p-4 text-[15px]">
                    {review.content}
                  </div>
                )}
              {images.map((src, index) => (
                <img key={src} alt={`Image ${index + 1}`} src={src} className="max-h-96 rounded-lg object-contain" />
              ))}
              {review.comments.map((each, index) => (
                <blockquote key={index} className="whitespace-pre-wrap wrap-anywhere border-l-2 border-line pl-3">
                  {each}
                </blockquote>
              ))}
              {review.canComment ?
                (
                  <form onSubmit={send} className="flex flex-col gap-2">
                    <label htmlFor={field} className="text-[14px] font-medium">Comment</label>
                    <Textarea
                      id={field}
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      className="min-h-24"
                    />
                    <Button type="submit" className="self-start" disabled={comment.trim() === ""}>Send comment</Button>
                  </form>
                ) :
                <p className="text-[13px] text-fg-muted">The owner shared this copy to view only.</p>}
            </>
          )}
      </div>
    </section>
  )
}

// Links to the tab's copies of `ids`, by id, filled in as each is made.
function useBlobLinks(of: ReadonlyArray<string>): Readonly<Record<string, string>> {
  const [links, setLinks] = useState<Readonly<Record<string, string>>>({})
  const key = of.join(",")

  useEffect(() => {
    const ids = key === "" ? [] : key.split(",")
    let live = true
    void Promise.all(ids.map((id) => blobUrl(id).then((url) => [id, url] as const))).then((pairs) => {
      if (live) {
        setLinks(Object.fromEntries(pairs.filter((pair): pair is readonly [string, string] => pair[1] !== undefined)))
      }
    })

    return () => {
      live = false
    }
  }, [key])

  return links
}
