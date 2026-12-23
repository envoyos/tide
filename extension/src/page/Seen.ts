// Posts that were actually on screen: a post counts once at least half of it stayed visible for half a second. Each is
// kept with the page it became visible on, and none that became visible on a private page or in the messages drawer (a
// post shared in messages).
import { isPrivatePage } from "@envoyos/tide-x/Pages"
import type { PageRecord } from "../capture/PageRecord.ts"
import { POST, postIdOf, PRIVATE_PANEL } from "../shared/PostDom.ts"

/** The least time a post must stay on screen to count as seen. */
export const MIN_DWELL_MS = 500

type SeenPost = Extract<PageRecord, { readonly kind: "seen" }>["posts"][number]

/**
 * Watches `document` for posts on screen; `take` hands over those seen so far (finishing the ones no longer on the
 * page), `leave` finishes every post on screen, when the tab is hidden.
 */
export const watchSeen = (document: Document) => {
  // When each post on screen became visible, and on which page.
  const visibleSince = new Map<Element, { readonly at: number; readonly pageUrl: string }>()
  const seen: Array<SeenPost> = []

  const finish = (article: Element, now: number) => {
    const since = visibleSince.get(article)
    if (since === undefined) return
    visibleSince.delete(article)
    const postId = postIdOf(article)
    if (postId === undefined || now - since.at < MIN_DWELL_MS) return
    seen.push({ postId, dwellMs: now - since.at, at: since.at, pageUrl: since.pageUrl })
  }

  const intersection = new IntersectionObserver((entries) => {
    const now = Date.now()
    const pageUrl = document.location.href
    const onPrivate = isPrivatePage(document.location.pathname)
    for (const entry of entries) {
      if (!entry.isIntersecting) finish(entry.target, now)
      else if (onPrivate || entry.target.closest(PRIVATE_PANEL) !== null) visibleSince.delete(entry.target)
      else visibleSince.set(entry.target, { at: now, pageUrl })
    }
  }, { threshold: 0.5 })

  const observe = (node: Node) => {
    if (!(node instanceof Element)) return
    if (node.matches(POST)) intersection.observe(node)
    for (const article of node.querySelectorAll(POST)) intersection.observe(article)
  }
  observe(document.documentElement)
  const changes = new MutationObserver((mutations) => {
    for (const mutation of mutations) mutation.addedNodes.forEach(observe)
  })
  changes.observe(document.documentElement, { childList: true, subtree: true })

  return {
    disconnect: () => {
      changes.disconnect()
      intersection.disconnect()
      visibleSince.clear()
    },
    take: (): ReadonlyArray<SeenPost> => {
      const now = Date.now()
      // A copy of the keys: finishing a post removes it from the map.
      for (const article of Array.from(visibleSince.keys())) if (!article.isConnected) finish(article, now)
      return seen.splice(0)
    },
    leave: () => {
      const now = Date.now()
      for (const article of Array.from(visibleSince.keys())) finish(article, now)
    }
  }
}
