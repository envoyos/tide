/**
 * What draft review sharing needs from the page beyond `fetch`: the Review dialog's thumbnails point at the server's
 * `/tide/reviews/…/images/…` route, which an `<img>` loads without `fetch`, so they are pointed at the world's copy of the
 * image instead; and a share link, which would open Core's review page on another host, opens the preview's own review
 * page over the app.
 * @stability unstable
 * @since 0.0.1
 */
import { bindPersistentLayer } from "@ui-sdk/core"
import { StrictMode } from "react"
import { createRoot, type Root } from "react-dom/client"

import { blobUrl } from "./blobs.ts"
import { ReviewPage } from "./share/ReviewPage.tsx"
import { previewStore } from "./store.ts"
import { REVIEW_ORIGIN } from "./world/reviews.ts"

const IMAGE = /^\/tide\/reviews\/[^/]+\/images\/([^/?#]+)$/

let installed = false

/**
 * Installs both once a page; each reads the tab's current store. Later calls do nothing.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export const fakeSharing = () => {
  if (installed) return
  installed = true

  const setAttribute = HTMLImageElement.prototype.setAttribute
  HTMLImageElement.prototype.setAttribute = function(this: HTMLImageElement, name: string, value: string) {
    const media = name === "src" ? IMAGE.exec(value)?.[1] : undefined
    if (media === undefined || !previewStore().world.media.has(media)) return setAttribute.call(this, name, value)

    // The image's bytes are in the tab's blob store: point the image at their link once it is made.
    void blobUrl(media).then((url) => setAttribute.call(this, name, url ?? value))
  }

  let page: { readonly root: Root; readonly host: HTMLElement; readonly unbind: () => void } | undefined
  const close = () => {
    page?.root.unmount()
    page?.unbind()
    page?.host.remove()
    page = undefined
  }

  // Captured before the app sees it, so the link's own new tab never opens.
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null
    const url = link?.getAttribute("href")
    if (url === undefined || url === null || !url.startsWith(`${REVIEW_ORIGIN}/`)) return

    event.preventDefault()
    close()

    // In the top layer and live over the Review dialog it opened from, as a new tab would be.
    const host = document.createElement("div")
    host.popover = "manual"
    host.style.cssText = "inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0"
    document.body.append(host)
    host.showPopover()

    page = { root: createRoot(host), host, unbind: bindPersistentLayer(host) }
    page.root.render(
      <StrictMode>
        <ReviewPage url={url} onClose={close} />
      </StrictMode>
    )
  }, true)
}
