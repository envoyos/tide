import { assert, describe, it } from "@effect/vitest"
import { installHook } from "../../../../src/content/page/Hook.ts"
import { openRelay } from "../../../utils/Relay.ts"
import { serveX } from "../../../utils/XServer.ts"

serveX(window)
installHook(window)

describe("installHook", () => {
  it("responses before the relay's channel opens: held, then handed over; then to the one a reload brings", async () => {
    await (await fetch("https://x.com/i/api/graphql/abc/TweetDetail")).text()

    const relay = openRelay(window)
    assert.strictEqual((await relay.next("response")).operation, "TweetDetail")

    const reloaded = openRelay(window)
    relay.leave()
    await (await fetch("https://x.com/i/api/graphql/abc/UserTweets")).text()
    assert.strictEqual((await reloaded.next("response")).operation, "UserTweets")
  })
})
