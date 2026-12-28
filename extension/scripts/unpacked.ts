/**
 * Drives the built extension in Chromium against a made-up X and a made-up Tide, and fails when anything a person can
 * run into in normal use lands in Chrome's list of extension errors or in X's console: Tide down, refusing or
 * answering strangely, X changing its answers, tabs that come and go, and the extension reloaded with X open
 * or updated between two starts of the browser.
 *
 * `node scripts/unpacked.ts` after `pnpm build`; pass a folder to drive another unpacked build.
 * @internal
 */
import { extensionId } from "@envoyos/tide-domain/Contract"
import { execFileSync } from "node:child_process"
import { appendFileSync, cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import type { IncomingMessage, ServerResponse } from "node:http"
import { createServer } from "node:https"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { text } from "node:stream/consumers"
import { type BrowserContext, chromium, type Page } from "playwright"

const TIDE = "https://tide.example.test"
const X = "https://x.com"

const root = mkdtempSync(join(tmpdir(), "tide-unpacked-"))
const dist = join(root, "dist")
cpSync(resolve(process.argv[2] ?? new URL("../dist", import.meta.url).pathname), dist, { recursive: true })

// No one can press Allow in a headless browser: this copy may reach the made-up Tide from the start.
const manifestFile = join(dist, "manifest.json")
const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as {
  readonly host_permissions: Array<string>
  readonly background: { readonly service_worker: string }
}
manifest.host_permissions.push(`${TIDE}/*`)
writeFileSync(manifestFile, JSON.stringify(manifest))
// Logs each time the background starts: a list that misses it would miss everything else.
const CANARY = "listed on purpose"
appendFileSync(join(dist, manifest.background.service_worker), `;console.error(${JSON.stringify(CANARY)})`)

execFileSync("openssl", [
  "req",
  "-x509",
  "-newkey",
  "rsa:2048",
  "-nodes",
  "-days",
  "2",
  "-subj",
  "/CN=tide.example.test",
  "-keyout",
  join(root, "key.pem"),
  "-out",
  join(root, "cert.pem")
], { stdio: "ignore" })
const certificate = { key: readFileSync(join(root, "key.pem")), cert: readFileSync(join(root, "cert.pem")) }

type Answer = (request: IncomingMessage, response: ServerResponse) => void
const json = (status: number, body: unknown): Answer => (_, response) =>
  void response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body))
const page = (status: number, body: string): Answer => (_, response) =>
  void response.writeHead(status, { "content-type": "text/html" }).end(body)

const serve = async (answer: Answer) => {
  const server = createServer(certificate, (request, response) => {
    if (request.method !== "OPTIONS") return answer(request, response)
    response.writeHead(204, {
      "access-control-allow-origin": request.headers.origin ?? "*",
      "access-control-allow-headers": request.headers["access-control-request-headers"] ?? "*"
    }).end()
  })
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening))
  return { server, port: (server.address() as AddressInfo).port }
}

const HOME = `<!doctype html><html><body style="background:#fff"><main data-testid="primaryColumn"></main>
<a id="next" href="/explore">Explore</a>
<script>window.load = (operation, body) => fetch("/i/api/graphql/q1/" + operation + "?variables=%7B%22count%22%3A20%7D", { headers: { "x-body": encodeURIComponent(JSON.stringify(body)) } }).then((r) => r.text())</script>
</body></html>`
const x = await serve((request, response) => {
  const asked = request.headers["x-body"]
  if (request.url!.includes("Dropped")) return void request.socket.destroy()
  if (typeof asked !== "string") return page(200, HOME)(request, response)
  response.writeHead(200, { "content-type": "application/json" }).end(decodeURIComponent(asked))
})

const DEVICE = {
  id: "device_01jf8zq3m27ab8c4d5e6f7g8h1",
  userId: "user_01jf8zq3m27ab8c4d5e6f7g8h1",
  name: "Chromium",
  scopes: ["ingest", "read", "ask"],
  createdAt: "2026-12-01T00:00:00.000Z",
  lastUsedAt: null,
  revokedAt: null
}
const ME = { device: DEVICE, user: { id: DEVICE.userId, name: "Owner", createdAt: DEVICE.createdAt }, accounts: [] }

// How Tide answers uploads; everything else it always answers well.
let upload: Answer = json(200, {})
let uploads = 0
const stored: Array<string> = []
const well: Answer = async (request, response) => {
  uploads += 1
  const body = await new Response(
    new Blob([await new Response(request as unknown as ReadableStream).arrayBuffer()]).stream()
      .pipeThrough(new DecompressionStream("gzip"))
  ).text()
  stored.push(body)
  const { batchId, records } = JSON.parse(body) as { batchId: string; records: ReadonlyArray<unknown> }
  json(200, { batchId, kept: records.length, duplicate: false, records: records.length })(request, response)
}
const answerTide: Answer = async (request, response) => {
  const path = new URL(request.url!, TIDE).pathname
  if (path === "/tide/devices/pair") {
    await text(request)
    return json(200, { device: DEVICE, token: "tide_extension_unpacked" })(request, response)
  }
  if (path === "/settings/extension") return page(200, "<!doctype html><title>Tide</title>")(request, response)
  if (path === "/tide/ingest") return upload(request, response)
  if (path === "/tide/devices/me") return me(request, response)
  return json(404, { _tag: "NotFound", resource: "page", id: path })(request, response)
}
let me: Answer = json(200, ME)
upload = well
const tide = await serve(answerTide)

const launch = () =>
  chromium.launchPersistentContext(join(root, "profile"), {
    channel: "chromium",
    headless: true,
    ignoreHTTPSErrors: true,
    // Playwright turns it off; people have it, and Chrome cuts a page's messages short when it goes in there.
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      `--host-resolver-rules=MAP x.com:443 127.0.0.1:${x.port}, MAP tide.example.test:443 127.0.0.1:${tide.port}`,
      "--ignore-certificate-errors"
    ]
  })

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const until = async (what: string, check: () => boolean | Promise<boolean>, ms = 15_000) => {
  const from = Date.now()
  while (!(await check())) {
    if (Date.now() - from > ms) throw new Error(`Timed out waiting until ${what}`)
    await wait(100)
  }
}

const failures: Array<string> = []
const expect = (what: string, holds: boolean) => {
  console.log(`${holds ? "ok  " : "FAIL"} ${what}`)
  if (!holds) failures.push(what)
}

let context: BrowserContext | undefined
try {
  context = await launch()
  const admin = await context.newPage()
  await admin.goto("chrome://extensions")
  await admin.evaluate(async (id) => {
    const api = (chrome as any).developerPrivate
    await api.updateProfileConfiguration({ inDeveloperMode: true })
    await api.updateExtensionConfiguration({ extensionId: id, errorCollection: true })
  }, extensionId)
  const reload = () =>
    admin.evaluate((id) => (chrome as any).developerPrivate.reload(id, { failQuietly: true }), extensionId)
  // Its background started before Chrome was told to keep errors.
  await reload()
  await wait(1500)

  // What Chrome shows under "Errors", since the last look.
  const listed = async (): Promise<ReadonlyArray<string>> =>
    admin.evaluate(async (id) => {
      const api = (chrome as any).developerPrivate
      const { runtimeErrors, manifestErrors } = await api.getExtensionInfo(id)
      await api.deleteExtensionErrors({ extensionId: id })
      return [...manifestErrors, ...runtimeErrors].map((error: any) =>
        `${error.severity ?? "manifest"} ${error.source}: ${error.message}`.slice(0, 400)
      )
    }, extensionId)

  const consoles: Array<string> = []
  const openX = async () => {
    const tab = await context!.newPage()
    tab.on("console", (message) => {
      if (message.type() !== "log" && !message.text().startsWith("Failed to load resource")) {
        consoles.push(message.text().slice(0, 300))
      }
    })
    tab.on("pageerror", (error) => consoles.push(String(error).slice(0, 300)))
    await tab.goto(`${X}/home`)
    return tab
  }
  const load = (tab: Page, operation: string, body: unknown) =>
    tab.evaluate(([operation, body]) => (window as any).load(operation, body), [operation, body] as const)

  const popup = await context.newPage()
  await popup.goto(`chrome-extension://${extensionId}/popup.html`)
  const send = (message: object) =>
    popup.evaluate((message) => chrome.runtime.sendMessage(message), message) as Promise<any>
  const said = () => popup.evaluate(() => document.querySelector("header")!.innerText.replaceAll("\n", " | "))

  // Nothing expected may be listed, whatever happened up to now.
  const quiet = async (what: string) => {
    await wait(300)
    const errors = [
      ...(await listed()).filter((error) => !error.includes(CANARY)),
      ...consoles.splice(0).map((line) => `X console: ${line}`)
    ]
    expect(`${what}: no error`, errors.length === 0)
    for (const error of new Set(errors)) console.log(`       ${error}`)
  }

  expect("Chrome lists what the background logs", (await listed()).some((error) => error.includes(CANARY)))

  // As Tide's Settings does it: look for the extension, then open its page with the address and a code.
  const settings = await context.newPage()
  await settings.goto(`${TIDE}/settings/extension`)
  const connectPage = `chrome-extension://${extensionId}/connect.html`
  expect(
    "Tide sees the extension",
    await settings.evaluate((url) => fetch(url).then(({ ok }) => ok, () => false), connectPage)
  )
  await settings.evaluate((url) => {
    const frame = document.createElement("iframe")
    frame.src = url
    document.body.append(frame)
  }, connectPage)
  await wait(500)
  expect("no site can frame its page", settings.frames().every((frame) => !frame.url().startsWith(connectPage)))
  const [connect] = await Promise.all([
    context.waitForEvent("page"),
    settings.evaluate(
      (url) => void window.open(url),
      `${connectPage}#address=${encodeURIComponent(TIDE)}&code=ABCD-2345`
    )
  ])
  await connect.waitForSelector("h1")
  expect("the code leaves the address bar", connect.url() === connectPage)
  expect("nothing is sent before Connect is pressed", (await send({ type: "status" })).value.connection === "none")
  await connect.click("text=Connect >> nth=-1")
  await connect.waitForSelector("text=Connected to tide.example.test")
  expect("one press connects", (await send({ type: "status" })).value.connection === "connected")
  await connect.close()
  await settings.close()
  await quiet("connecting")

  const tab = await openX()
  await load(tab, "HomeTimeline", { data: { home: {} } })
  await until("a capture is queued", async () => (await send({ type: "status" })).value.queued.records > 0)
  await send({ type: "sync" })
  expect("a capture is uploaded", stored.some((body) => body.includes("HomeTimeline")))
  await quiet("browsing X")

  for (const body of [null, [], { data: null }, { data: { home: { home_timeline_urt: { instructions: 7 } } } }, "?"]) {
    await load(tab, "HomeTimeline", body)
    await load(tab, "TweetDetail", body)
    await load(tab, "UserByScreenName", body)
  }
  await load(tab, "SomethingNew", { data: 1 })
  await quiet("X answers in unknown shapes")

  await tab.evaluate(async () => {
    const page = window as any
    await page.load("Dropped", null).catch(() => undefined)
    await fetch("/i/api/graphql/q1/HomeTimeline?Dropped").catch(() => undefined)
    const aborted = new AbortController()
    const asked = fetch("/i/api/graphql/q1/HomeTimeline", { signal: aborted.signal }).catch(() => undefined)
    aborted.abort()
    await asked
  })
  await quiet("requests of X that fail or stop")

  await tab.click("#next")
  await tab.waitForLoadState()
  // A page out of the back-forward cache doesn't load again.
  await tab.goBack({ waitUntil: "commit" })
  await wait(500)
  await tab.goForward({ waitUntil: "commit" })
  await wait(500)
  await quiet("going back and forward")
  // Pages in the back-forward cache, left with captures on their way.
  await tab.evaluate(() => {
    void (window as any).load("HomeTimeline", { data: { home: {} } })
    history.pushState(null, "", "/explore/tabs")
    location.href = "/home"
  })
  await wait(1500)
  await quiet("leaving a page for the back-forward cache")
  const second = await openX()
  await load(second, "HomeTimeline", { data: { home: {} } })
  await second.close()
  await quiet("closing a tab")

  const strange: ReadonlyArray<readonly [string, Answer]> = [
    ["401", json(401, { _tag: "Unauthenticated" })],
    ["401 from a proxy", page(401, "<h1>Sign in</h1>")],
    ["403", json(403, { _tag: "Forbidden", reason: "missingScope" })],
    ["403 from a proxy", page(403, "<h1>Forbidden</h1>")],
    ["429", json(429, { _tag: "RateLimited", retryAfter: 60 })],
    ["429 from a proxy", page(429, "<h1>Slow down</h1>")],
    ["500", json(500, { _tag: "Internal" })],
    ["500 from a proxy", page(500, "<h1>Oops</h1>")],
    ["503", json(503, { _tag: "Unavailable", dependency: "platform", retryAfterSeconds: null })],
    ["503 from a proxy", page(503, "<h1>Restarting</h1>")],
    ["a sign-in page", page(200, "<h1>Sign in</h1>")],
    ["426", json(426, { _tag: "ClientOutdated", serverVersion: 99 })],
    ["a dropped connection", (request) => void request.socket.destroy()]
  ]
  for (const [name, answer] of strange) {
    await send({ type: "pair", serverUrl: TIDE, code: "ABCD-2345" })
    await load(tab, "HomeTimeline", { data: { home: {} } })
    await until("a capture is queued", async () => (await send({ type: "status" })).value.queued.records > 0)
    upload = answer
    me = answer
    await send({ type: "sync" })
    await wait(1100)
    console.log(`     ${name}: ${await said()}`)
    await quiet(`tide answers ${name}`)
    upload = well
    me = json(200, ME)
  }

  await send({ type: "pair", serverUrl: TIDE, code: "ABCD-2345" })
  await context.setOffline(true)
  await popup.evaluate(() => chrome.runtime.sendMessage({ type: "sync" }))
  await wait(1100)
  console.log(`     offline: ${await said()}`)
  await quiet("the computer is offline")
  await context.setOffline(false)

  await popup.close()
  for (const time of ["first", "second"]) {
    await reload()
    await wait(12_000)
    const hint = await tab.evaluate(() => [...document.querySelectorAll("button")].map((button) => button.innerText))
    expect(`X shows no hint after the ${time} reload`, hint.length === 0)
    const before = stored.length
    await load(tab, "UserTweets", { data: { time } })
    const again = await context.newPage()
    await again.goto(`chrome-extension://${extensionId}/popup.html`)
    await wait(500)
    await again.evaluate(() => chrome.runtime.sendMessage({ type: "sync" }))
    expect(
      `the open X tab goes on after the ${time} reload`,
      stored.slice(before).some((body) => body.includes("UserTweets"))
    )
    await again.close()
    await quiet(`the ${time} reload with X open`)
  }

  // Another build in the same folder, found as the browser starts, and asked before Chrome has switched to it.
  await context.close()
  const worker = `next-${manifest.background.service_worker}`
  renameSync(join(dist, manifest.background.service_worker), join(dist, worker))
  writeFileSync(
    manifestFile,
    JSON.stringify({ ...manifest, version: "99.0.0", background: { ...manifest.background, service_worker: worker } })
  )
  context = await launch()
  const early = await context.newPage()
  await early.goto(`chrome-extension://${extensionId}/popup.html`)
  for (const time of ["as the browser starts", "again"]) {
    const shown = await early.waitForSelector("header", { timeout: 8000 }).then(() => true, () => false)
    expect(`the popup opened ${time} after an update shows`, shown)
    await early.reload()
  }
} finally {
  await context?.close()
  x.server.close()
  tide.server.close()
  rmSync(root, { recursive: true, force: true })
}
console.log(`${uploads} uploads`)
if (failures.length > 0) {
  console.error(`${failures.length} failed`)
  process.exitCode = 1
}
