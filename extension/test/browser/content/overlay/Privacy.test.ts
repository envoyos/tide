import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { mount } from "../../../../src/content/overlay/Mount.tsx"
import { articleOf, overlayPostId } from "../../../../src/content/overlay/Selectors.ts"
import { postIdOf } from "../../../../src/content/PostDom.ts"
import { DEFAULT_SETTINGS } from "../../../../src/platform/Settings.ts"
import home from "../../../fixtures/x/home.html?raw"

const page = document.createElement("div")
const path = location.href
beforeEach(() => {
  page.innerHTML = home
  document.body.append(page)
})
afterEach(() => {
  page.remove()
  history.replaceState(null, "", path)
})

const eventually = (check: () => void) => Effect.promise(() => vi.waitFor(check))

describe("tide in X", () => {
  it.live.each(["/messages/17", "/settings/account", "/i/chat", "/login", "/i/payments"])(
    "leaves %s alone",
    Effect.fnUntraced(function*(route) {
      history.replaceState(null, "", route)
      const before = page.innerHTML
      yield* mount(DEFAULT_SETTINGS.overlay)
      assert.strictEqual(page.innerHTML, before)
    })
  )

  it.live(
    "shows Ask before lookup on reposts without a timestamp element",
    Effect.fnUntraced(function*() {
      history.replaceState(null, "", "/home")
      const article = page.querySelector("article")!
      article.querySelector("time")!.remove()
      article.querySelector("[data-testid='reply']")!.remove()
      article.insertAdjacentHTML("afterbegin", "<div role=\"link\"><a href=\"/other/status/12\">Quote</a></div>")
      assert.strictEqual(postIdOf(article), "42")

      yield* mount(DEFAULT_SETTINGS.overlay)
      yield* eventually(() => assert.isNotNull(article.querySelector("[role='group'] > span")))
    })
  )

  it.live(
    "places Ask next to each bookmark and follows replacements without a floating fallback",
    Effect.fnUntraced(function*() {
      history.replaceState(null, "", "/sam/status/42")
      const article = page.querySelector("article")!
      const group = article.querySelector("[role=group]")!
      group.insertAdjacentHTML("beforeend", "<div><button data-testid='bookmark'></button></div>")
      const reply = article.cloneNode(true) as HTMLElement
      reply.querySelector("a[href*='/status/']")!.setAttribute("href", "/sam/status/43")
      article.after(reply)
      article.querySelector("a[href*='/status/']")!.remove()
      assert.equal(postIdOf(article), "42")
      assert.equal(postIdOf(reply), "43")
      const wrapper = group.querySelector<HTMLElement>("div")!
      wrapper.style.display = "flex"
      wrapper.style.flexDirection = "column"

      const before = document.body.childElementCount
      yield* mount(DEFAULT_SETTINGS.overlay)
      yield* eventually(() => {
        assert.equal(wrapper.previousElementSibling?.tagName, "SPAN")
        assert.isNotNull(reply.querySelector("span + [data-testid=bookmark]"))
      })
      group.innerHTML = "<button data-testid='removeBookmark'></button>"
      yield* eventually(() => assert.isNotNull(group.querySelector("span + [data-testid=removeBookmark]")))
      article.remove()
      reply.remove()
      assert.strictEqual(document.body.childElementCount, before)
    })
  )

  it.live(
    "finds the focused post and replies from their bookmark rows without tweet test IDs",
    Effect.fnUntraced(function*() {
      history.replaceState(null, "", "/sam/status/42")
      page.innerHTML = `
      <main>
        <div data-testid="cellInnerDiv">
          <a href="/sam">Sam</a><time>Now</time>
          <div data-testid="quoteTweet"><article><time>Quote</time></article></div>
          <div role="group"><button aria-label="6 Bookmarks. Bookmark"></button></div>
        </div>
        <div data-testid="cellInnerDiv">
          <div role="link"><a href="/jo/status/17"><time>Yesterday</time></a></div>
          <div role="group"><button aria-label="Remove bookmark"></button></div>
        </div>
      </main>`
      yield* mount(DEFAULT_SETTINGS.overlay)
      yield* eventually(() => assert.lengthOf(page.querySelectorAll("span + button"), 2))
      const focused = page.querySelector("[data-testid=cellInnerDiv]")!
      const id = overlayPostId(focused)!
      assert.equal(id, "42")
      assert.equal(articleOf(id), focused)
    })
  )

  it.live(
    "mounts in X's bookmark cluster and ignores the quoted post's permalink",
    Effect.fnUntraced(function*() {
      history.replaceState(null, "", "/home")
      page.innerHTML = `<article role="none"><article role="none">
      <a aria-hidden="true" href="/jo/status/77"></a>
      <article><a href="/jo/status/77">Yesterday</a></article>
      <div role="group">
        <a href="/sam/status/42/analytics">Views</a>
        <div style="display:flex"><div><span style="display:contents" data-engagement-action="bookmark"><button>Save</button></span></div>
          <span data-engagement-action="share"><button>Share</button></span>
        </div>
      </div>
    </article></article>`
      const bookmark = page.querySelector("[data-engagement-action=bookmark]")!
      const post = bookmark.closest("article")!
      assert.equal(postIdOf(post), "42")
      assert.equal(postIdOf(page.querySelector("article")!), undefined)
      yield* mount(DEFAULT_SETTINGS.overlay)
      yield* eventually(() => assert.equal(bookmark.parentElement?.previousElementSibling?.tagName, "SPAN"))
      assert.lengthOf(page.querySelectorAll("span[title='Ask tide']"), 1)
    })
  )

  it.live(
    "skips the messages drawer and removes Check on private navigation",
    Effect.fnUntraced(function*() {
      history.replaceState(null, "", "/home")
      const drawer = page.querySelector("[data-testid='DMDrawer']")!
      const before = drawer.innerHTML
      const composer = page.querySelector("#composer")!
      yield* mount(DEFAULT_SETTINGS.overlay)

      assert.strictEqual(composer.childElementCount, 3)
      assert.strictEqual(drawer.innerHTML, before)
      history.replaceState(null, "", "/messages")
      window.dispatchEvent(new PopStateEvent("popstate"))
      assert.strictEqual(composer.childElementCount, 2)
    })
  )
})
