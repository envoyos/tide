// Runs in X's page, before X's scripts. Wraps `fetch` and `XMLHttpRequest` so a copy of each response tide reads is
// handed to the relay; X's requests and responses are never changed, delayed or sent again. Request headers (where
// cookies and tokens live) are never read, and responses tide doesn't read are never opened: of those, only the
// operation's name, status and declared size are reported, once per page, so an operation X renamed shows up. Nothing
// is recorded on a private page (messages, settings, sign-in, payments): not its requests, not that it was opened.
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { isPrivatePage } from "@envoyos/tide-x/Pages"
import type { PageRecord } from "../../capture/PageRecord.ts"
import {
  askedOf,
  requestOf,
  responseOf,
  unknownOf,
  type UnknownRequest,
  unknownResponseOf,
  type XRequest
} from "../../capture/Requests.ts"
import { isChannelOffer, LEFT, TAKEN } from "./Channel.ts"

/** Records held until the relay's port arrives; past this many the oldest go. */
const WAITING_LIMIT = 500

/**
 * Installs the hook on `page`: records go to the relay through the first channel the relay offers, and once that one
 * leaves through the last one offered since.
 */
export const installHook = (page: Window & typeof globalThis): void => {
  let port: MessagePort | undefined
  let next: MessagePort | undefined
  const waiting: Array<PageRecord> = []

  const isPrivate = () => isPrivatePage(page.location.pathname)

  const emit = (record: PageRecord) => {
    if (port !== undefined) return port.postMessage(record)
    waiting.push(record)
    if (waiting.length > WAITING_LIMIT) waiting.shift()
  }

  const take = (offered: MessagePort) => {
    port = offered
    // The relay leaves when the extension was reloaded. What X loads until the next one is here waits.
    offered.onmessage = ({ data }) => {
      if (data !== LEFT || port !== offered) return
      port = undefined
      const following = next
      next = undefined
      if (following !== undefined) take(following)
    }
    offered.postMessage(TAKEN)
    for (const record of waiting.splice(0)) offered.postMessage(record)
  }

  page.addEventListener("message", (event) => {
    if (!isChannelOffer(event, page)) return
    event.stopImmediatePropagation()
    if (port === undefined) take(event.ports[0]!)
    else next = event.ports[0]
  }, { capture: true })

  const captured = (
    request: XRequest,
    asked: ReturnType<typeof askedOf>,
    method: string,
    status: number,
    contentType: string | null,
    body: string
  ) => {
    // The page may have become a private one while X answered.
    if (isPrivate()) return
    const record = responseOf({ request, asked, method, status, contentType, body, pageUrl: page.location.href })
    if (record !== undefined) emit(record)
  }

  // Each unknown operation once per page it was seen on.
  const reported = new Set<string>()
  const unknown = (request: UnknownRequest, method: string, status: number, contentLength: string | null) => {
    if (isPrivate()) return
    const key = `${request.operation}|${request.pagePath}`
    if (reported.has(key)) return
    reported.add(key)
    emit(unknownResponseOf({ request, method, status, contentLength }))
  }

  // X's own requests fail all the time: offline, blocked, or dropped because the person moved on. X handles its copy, and
  // tide has nothing to read.
  const notAnswered = () => undefined

  // Only a mistake of tide's own ends here. The page can read this too, so it never says what was being read.
  const reportDefect = () => page.console.error("tide failed to keep a response of X's")

  const nativeFetch = page.fetch
  const fetch = function(this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    const pending = nativeFetch.call(this, input, init)
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
      const request = requestOf(url, page.location.href)
      if (request !== undefined) {
        const method = init?.method ?? (input instanceof Request ? input.method : "GET")
        const asked = askedOf(request, init?.body)
        pending.then((response) => {
          const contentType = response.headers.get("content-type")
          if (!/json/.test(contentType ?? "")) return
          return response.clone().text().then(
            (body) => captured(request, asked, method, response.status, contentType, body),
            notAnswered
          )
        }, notAnswered).catch(reportDefect)
      } else {
        const other = unknownOf(url, page.location.href)
        if (other !== undefined) {
          const method = init?.method ?? (input instanceof Request ? input.method : "GET")
          pending.then(
            (response) => unknown(other, method, response.status, response.headers.get("content-length")),
            notAnswered
          ).catch(reportDefect)
        }
      }
    } catch {
      // Capturing must never break X: a request tide can't read is simply not captured.
    }
    return pending
  }
  Object.defineProperty(fetch, "toString", { value: () => nativeFetch.toString() })
  page.fetch = fetch as typeof page.fetch

  const opened = new WeakMap<XMLHttpRequest, { request: XRequest; method: string }>()
  const openedUnknown = new WeakMap<XMLHttpRequest, { request: UnknownRequest; method: string }>()
  const XHR = page.XMLHttpRequest.prototype
  const nativeOpen = XHR.open as (this: XMLHttpRequest, ...args: Array<unknown>) => void
  const nativeSend = XHR.send
  XHR.open = function(this: XMLHttpRequest, method: string, url: string | URL, ...rest: Array<unknown>) {
    try {
      opened.delete(this)
      openedUnknown.delete(this)

      const request = requestOf(String(url), page.location.href)
      if (request !== undefined) opened.set(this, { request, method })
      else {
        const other = unknownOf(String(url), page.location.href)
        if (other !== undefined) openedUnknown.set(this, { request: other, method })
      }
    } catch {
      // As for fetch: never break X.
    }
    // Passed on as called: `open(method, url)` and `open(method, url, async, …)` differ.
    return nativeOpen.apply(this, [method, url, ...rest])
  } as typeof XHR.open
  XHR.send = function(this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
    const other = openedUnknown.get(this)
    if (other !== undefined) {
      this.addEventListener("load", () => {
        try {
          if (openedUnknown.get(this) !== other) return
          unknown(other.request, other.method, this.status, this.getResponseHeader("content-length"))
        } catch {
          // As for fetch: never break X.
        }
      }, { once: true })
    }
    const pending = opened.get(this)
    if (pending !== undefined) {
      const asked = askedOf(pending.request, body)
      this.addEventListener("load", () => {
        try {
          if (opened.get(this) !== pending) return
          if (this.responseType !== "" && this.responseType !== "text" && this.responseType !== "json") return
          const text = this.responseType === "json" ? JSON.stringify(this.response) : this.responseText
          captured(pending.request, asked, pending.method, this.status, this.getResponseHeader("content-type"), text)
        } catch {
          // As for fetch: never break X.
        }
      }, { once: true })
    }
    return nativeSend.call(this, body)
  }

  // "Copy link" writes the post's link from X's own code: kept as the link, never any other text copied.
  const clipboard = page.navigator.clipboard as Clipboard | undefined
  if (clipboard?.writeText !== undefined) {
    const nativeWriteText = clipboard.writeText
    clipboard.writeText = function(this: Clipboard, text: string) {
      try {
        const value = String(text)
        const postId = value.match(/^https:\/\/(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/)?.[1]
        if (postId !== undefined && !isPrivate()) {
          emit({
            kind: "ui",
            action: "clipboard",
            at: Date.now(),
            pageUrl: page.location.href,
            post: { id: postId as XPostId },
            target: { href: value }
          })
        }
      } catch {
        // As for fetch: never break X.
      }
      return nativeWriteText.call(this, text)
    }
  }

  // Pages opened in X's single-page app, and how: a load (or reload), a link, back or forward.
  let lastUrl = ""
  const navigated = (how: string) => {
    if (page.location.href === lastUrl) return
    lastUrl = page.location.href
    if (isPrivate()) return
    const entry = page.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
    emit({ kind: "nav", url: page.location.href, how: how === "load" && entry?.type === "reload" ? "reload" : how })
  }
  for (const name of ["pushState", "replaceState"] as const) {
    const native = page.history[name]
    page.history[name] = function(this: History, ...args: Parameters<History["pushState"]>) {
      const result = native.apply(this, args)
      try {
        navigated(name)
      } catch {
        // As for fetch: never break X.
      }
      return result
    }
  }
  page.addEventListener("popstate", () => navigated("popstate"))
  navigated("load")
}
