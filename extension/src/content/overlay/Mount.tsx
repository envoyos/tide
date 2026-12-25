/**
 * tide's interface on the page X shows: Ask and dots on posts, badges on people, Check in the composer, and the panel.
 * @stability unstable
 * @since 0.0.1
 */
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { PersonBadges } from "@envoyos/tide-ui/tide/overlay/person-badges"
import { isPrivatePage, pageKindOf } from "@envoyos/tide-x/Pages"
import * as Effect from "effect/Effect"
import type * as Fiber from "effect/Fiber"
import * as FiberHandle from "effect/FiberHandle"
import { createElement, type ReactNode } from "react"
import type { OverlaySettings } from "../../platform/Settings.ts"
import { ask, problemWords } from "../../protocol/Background.ts"
import type { OverlayRead, View } from "../../protocol/Overlay.ts"
import { authorOf, TIDE_HOST } from "../PostDom.ts"
import { Actions } from "./Actions.tsx"
import { AskPanel } from "./AskPanel.tsx"
import { Check } from "./Check.tsx"
import { hostAt } from "./Host.ts"
import { allowed, editorFor, overlayPostId, X } from "./Selectors.ts"

const profileHandle = (element: Element) => {
  const hover = element.closest(X.hover)
  const path = hover
    ? hover.querySelector(X.profileLink)?.getAttribute("href")
    : pageKindOf(location.pathname) === "profile"
    ? location.pathname
    : null
  return path?.match(/^\/([a-zA-Z0-9_]{1,15})(?:\/|$)/)?.[1]?.toLowerCase()
}

// Where Ask goes on a post, and what it is: worked out once per post and again only after X changes the post.
interface Placement {
  readonly postId: XPostId
  readonly author: string | undefined
  readonly anchor: Element | null
  readonly before: boolean
}

const placementOf = (element: Element): Placement | null => {
  const postId = overlayPostId(element)
  const bookmark = [...element.querySelectorAll(X.bookmark)].find((button) =>
    button.closest(X.post) === element && !button.closest("[data-testid='quoteTweet']")
  )
  const actions = bookmark?.closest("[role='group']") ??
    [...element.querySelectorAll(X.actions)].find((group) =>
      group.closest(X.post) === element && !group.closest("[data-testid='quoteTweet']")
    )
  if ((!bookmark && !actions) || !postId) return null
  // Keep the drop in the bookmark cluster even when X nests the button inside several wrappers.
  let anchor = bookmark?.closest("button, [role='button']") ?? bookmark ?? actions ?? null
  if (
    bookmark?.matches("[data-engagement-action]") && bookmark.parentElement?.parentElement &&
    bookmark.parentElement !== actions &&
    getComputedStyle(bookmark.parentElement.parentElement).display === "flex"
  ) {
    anchor = bookmark.parentElement
  } else if (bookmark) {
    while (
      anchor?.parentElement && anchor.parentElement !== actions &&
      anchor.parentElement !== element &&
      (getComputedStyle(anchor.parentElement).flexDirection === "column" ||
        getComputedStyle(anchor.parentElement).overflowX === "hidden")
    ) {
      anchor = anchor.parentElement
    }
  }
  return { postId, author: authorOf(element), anchor, before: !!bookmark }
}

// Whether `nodes` are only text (a count or a time X updates) or tide's own hosts: nothing the overlay places by.
const isInert = (nodes: NodeList) =>
  [...nodes].every((node) => node instanceof Text || (node instanceof Element && node.hasAttribute(TIDE_HOST)))

/** How long the overlay lets X's changes settle before it looks again. */
const SETTLE_MS = 150

/** Runs an effect in place of the one it ran before, which is interrupted. */
type Replace = (effect: Effect.Effect<void>) => Fiber.Fiber<void>

const place = (settings: OverlaySettings, reading: Replace, opening: Replace) => {
  const hosts = new Map<Element, ReturnType<typeof hostAt>>()
  // What each host last rendered: a host re-renders only when that changes.
  const rendered = new Map<Element, string>()
  let placements = new WeakMap<Element, Placement | null>()
  const visible = new Set<Element>()
  const watched = new Set<Element>()
  let panel: ReturnType<typeof hostAt> | undefined
  let view: View | null = null
  let pending: number | undefined
  let previous = ""
  let stopped = false

  let panelPost: XPostId | undefined
  const hide = () => {
    if (!panel) return
    panel.host.hidden = true
    panel.host.style.display = "none"
  }
  const close = () => {
    panelPost = undefined
    opening(Effect.void)
    panel?.remove()
    panel = undefined
  }
  const dock = () => {
    if (!panel || panel.host.hidden) return
    const right = document.querySelector(X.primary)?.getBoundingClientRect().right
    const room = right === undefined ? 0 : innerWidth - right - 24
    const wide = innerWidth >= 1100 && room >= 410
    Object.assign(panel.host.style, {
      position: "fixed",
      zIndex: "2147483646",
      height: "min(760px, calc(100dvh - 24px))",
      bottom: "12px",
      left: wide ? `${right! + 12}px` : "auto",
      right: wide ? "auto" : "12px",
      width: wide ? `${Math.min(460, room)}px` : "min(460px, calc(100vw - 24px))",
      display: "block"
    })
  }
  const open = (postId: XPostId) => {
    if (stopped || isPrivatePage(location.pathname)) return
    if (panel && panelPost === postId) {
      panel.host.hidden = false
      dock()
      return
    }
    close()
    panelPost = postId
    panel = hostAt(document.body)
    dock()
    const { root } = panel
    const show = (result: View) => root.render(<AskPanel postId={postId} view={result} close={hide} />)
    const explain = (problem: string) => {
      panelPost = undefined
      root.render(
        <div className="rounded-xl border border-border bg-bg p-4 text-sm text-fg shadow-menu">
          <p role="alert">{problem}</p>
          <div className="mt-3 flex gap-4">
            <button type="button" onClick={() => open(postId)}>Try again</button>
            <button type="button" onClick={close}>Close</button>
          </div>
        </div>
      )
    }

    if (view) return show(view)

    root.render(<p role="status" className="rounded-xl bg-bg p-4 text-sm text-fg">Connecting to tide…</p>)
    opening(
      ask({ type: "overlayRead", postIds: [], handles: [] }).pipe(
        Effect.match({
          onFailure: (error) => problemWords(error),
          onSuccess: (result) => result ?? "Couldn’t connect to tide. Check the extension connection."
        }),
        Effect.map((result) => {
          if (isPrivatePage(location.pathname)) return
          if (typeof result === "string") explain(result)
          else show(result)
        })
      )
    )
  }

  // Renders `node` in the host at `anchor` unless that host already shows what `key` names.
  const render = (anchor: Element, key: string, node: () => ReactNode, before = false) => {
    const parent = before ? anchor.parentElement : anchor
    if (!parent) return
    let target = hosts.get(anchor)
    if (
      target &&
      (!target.host.isConnected || target.host.parentElement !== parent ||
        (before && target.host.nextSibling !== anchor))
    ) {
      target.remove()
      target = undefined
    }
    if (!target) {
      target = hostAt(parent, before ? anchor : null)
      hosts.set(anchor, target)
      rendered.delete(anchor)
    }
    if (rendered.get(anchor) === key) return
    rendered.set(anchor, key)
    target.root.render(node())
  }

  const placed = (element: Element) => {
    if (!placements.has(element)) placements.set(element, placementOf(element))
    return placements.get(element)!
  }

  const refresh = () => {
    pending = undefined
    if (stopped) return
    if (isPrivatePage(location.pathname)) return clear()
    const active = new Set<Element>()
    const postIds = new Set<XPostId>()
    const handles = new Set<string>()
    for (const item of watched) {
      if (!allowed(item)) {
        intersection.unobserve(item)
        watched.delete(item)
        visible.delete(item)
      }
    }
    const posts = settings.dots || settings.ask ? document.querySelectorAll(X.post) : []
    const observe = (items: Iterable<Element>) => {
      for (const item of items) {
        if (watched.has(item) || !allowed(item)) continue
        watched.add(item)
        intersection.observe(item)
      }
    }
    if (settings.dots) observe(posts)
    if (settings.badges) observe(document.querySelectorAll(`${X.profile}, ${X.hover}`))
    // Virtualized rows can have zero-height wrappers. The button belongs to the live action row,
    // while server lookups stay limited to posts that intersect the viewport.
    const targets = new Set(visible)
    if (settings.ask) {
      for (const post of posts) {
        if (placed(post) !== null) targets.add(post)
      }
    }
    for (const element of targets) {
      if (!allowed(element)) continue
      if (element.matches(X.post)) {
        const placement = placed(element)
        if (placement === null) continue
        const { anchor, author, before, postId } = placement
        if (settings.dots && visible.has(element)) postIds.add(postId)
        if (settings.badges && visible.has(element) && author && /^[a-zA-Z0-9_]{1,15}$/.test(author)) {
          handles.add(author.toLowerCase())
        }
        if (settings.ask || view) {
          if (!anchor || !allowed(anchor)) continue
          active.add(anchor)
          const entry = view?.posts.find((post) => post.postId === postId)
          const account = view?.accounts.find((a) => a.id === (entry?.open ?? entry?.posted)?.accountId)
          render(
            anchor,
            JSON.stringify([postId, view === null, entry, account]),
            () => createElement(Actions, { postId, view, settings, onOpen: open }),
            before
          )
          const host = hosts.get(anchor)?.host
          if (host) {
            host.title = settings.ask ? "Ask tide" : ""
            host.style.position = "relative"
            host.style.zIndex = "1"
          }
        }
      } else {
        if (element.matches(X.hover) && element.querySelector(X.profile)) continue
        const handle = profileHandle(element)
        if (!handle) continue
        handles.add(handle)
        const person = view?.people.find((p) => p.handle === handle)
        if (!person) continue
        active.add(element)
        const now = new Date()
        // The badge says how long someone has waited: once a minute is often enough to say it again.
        render(element, JSON.stringify([person, Math.floor(now.getTime() / 60_000)]), () => (
          <PersonBadges
            circle={person.circle}
            reply={person.reply}
            waitingSince={person.since === null ? null : new Date(person.since)}
            now={now}
          />
        ))
      }
    }
    if (settings.check) {
      for (const button of document.querySelectorAll(X.submit)) {
        if (!allowed(button) || !editorFor(button)) continue
        active.add(button)
        render(button, "check", () => <Check button={button} />, true)
      }
    }
    for (const [anchor, host] of hosts) {
      if (!active.has(anchor)) {
        host.remove()
        hosts.delete(anchor)
        rendered.delete(anchor)
      }
    }
    const request = { type: "overlayRead" as const, postIds: [...postIds], handles: [...handles] }
    const key = visible.size === 0 ? "" : JSON.stringify(request)
    if (previous === key) return
    previous = key
    reading(key ? read(request) : Effect.void)
  }
  // Waits for the scrolling to stop, then asks what tide knows. While it can't answer, the page shows what needs none.
  const read = (request: OverlayRead) =>
    Effect.gen(function*() {
      yield* Effect.sleep("300 millis")
      if (isPrivatePage(location.pathname)) return
      const answer = yield* ask(request).pipe(Effect.orElseSucceed(() => null))
      if (isPrivatePage(location.pathname)) return
      view = answer
      schedule()
    })
  // X changes the page many times a second while scrolling: the overlay looks once they settle.
  const schedule = () => {
    if (!stopped && pending === undefined) pending = window.setTimeout(refresh, SETTLE_MS)
  }
  const clear = () => {
    previous = ""
    view = null
    close()
    reading(Effect.void)
    for (const host of hosts.values()) host.remove()
    hosts.clear()
    rendered.clear()
    placements = new WeakMap()
    intersection.disconnect()
    visible.clear()
    watched.clear()
  }
  const intersection = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting && watched.has(entry.target)) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    schedule()
  })
  // A change inside a post makes its placement stale; new text and tide's own hosts coming and going change nothing.
  const observer = new MutationObserver((mutations) => {
    if (isPrivatePage(location.pathname)) return clear()
    let changed = false
    for (const mutation of mutations) {
      if (mutation.type === "childList" && isInert(mutation.addedNodes) && isInert(mutation.removedNodes)) continue
      changed = true
      const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement
      for (let post = target?.closest(X.post); post; post = post.parentElement?.closest(X.post)) {
        placements.delete(post)
      }
    }
    if (changed) schedule()
  })
  const theme = new MutationObserver(() => {
    panel?.theme()
    for (const host of hosts.values()) host.theme()
  })
  theme.observe(document.body, { attributes: true, attributeFilter: ["style", "class"] })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    // Not `aria-label`: X rewrites it on every count that ticks.
    attributeFilter: ["href", "data-testid", "data-engagement-action", "role"]
  })
  window.addEventListener("resize", dock)
  let path = location.pathname
  const navigate = () => {
    if (path === location.pathname) return
    close()
    path = location.pathname
    // A post's id can come from the page's address.
    placements = new WeakMap()
    if (isPrivatePage(path)) clear()
    else schedule()
  }
  window.addEventListener("popstate", navigate)
  const navigation = window.setInterval(navigate, 500)
  const expiry = window.setInterval(() => {
    previous = ""
    schedule()
  }, 60000)
  refresh()
  return () => {
    stopped = true
    window.removeEventListener("resize", dock)
    window.removeEventListener("popstate", navigate)
    clearInterval(navigation)
    clearInterval(expiry)
    clearTimeout(pending)
    observer.disconnect()
    theme.disconnect()
    clear()
  }
}

/**
 * Shows what `settings` turn on in X's page until the scope closes, then leaves the page as X made it. On private pages
 * nothing is read, shown or sent.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const mount = Effect.fnUntraced(function*(settings: OverlaySettings) {
  const reading = yield* FiberHandle.makeRuntime<never>()
  const opening = yield* FiberHandle.makeRuntime<never>()
  yield* Effect.acquireRelease(
    Effect.sync(() => place(settings, reading, opening)),
    (remove) => Effect.sync(remove)
  )
})
