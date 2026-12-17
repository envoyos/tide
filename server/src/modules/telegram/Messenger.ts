/**
 * Route owner alerts and replies through the installed application grant.
 * @stability unstable
 * @since 0.0.1
 */
import { InstalledSession } from "@envoyos/runtime/Installed"
import { notifications } from "@envoyos/runtime/Notifications"
import { Alert, Notifications } from "@envoyos/sdk/Notifications"
import { Context, DateTime, Effect, Layer, Option, Schema } from "effect"
import type { Ops } from "effect/chat/ChatAdapter"
import { ChatError, Transport } from "effect/chat/ChatError"
import { randomUUID } from "node:crypto"

type Post = Parameters<Ops["post"]>[1] & {
  readonly notification?: {
    readonly dedupe: string
    readonly category: string
  }
}

/**
 * A new response carries the current actions. The issuer invalidates the old interaction upon use.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Messenger extends Context.Service<Messenger, {
  readonly post: (thread: Parameters<Ops["post"]>[0], content: Post) => ReturnType<Ops["post"]>
  readonly edit: Ops["edit"]
}>()("@envoyos/tide-server/Messenger") {
  static readonly layer = Layer.sync(Messenger, () => {
    const post: Messenger["Service"]["post"] = Effect.fn("Tide.notify")(
      function*(thread, content) {
        const installed = yield* Effect.serviceOption(InstalledSession)
        if (Option.isNone(installed) || installed.value.actor.kind !== "owner" || installed.value.grant) {
          return yield* new ChatError({
            platform: thread.platform,
            op: "post",
            reason: new Transport({ retry: "denied" })
          })
        }

        const inbox = yield* Effect.service(Notifications).pipe(
          Effect.provide(notifications),
          Effect.provideService(InstalledSession, installed.value)
        )
        const { notification, actions = [] } = content
        const category = notification?.category ?? "conversation"
        const dedupe = notification
          ? notification.dedupe
          : "reply." + randomUUID()
        const choices = actions.flatMap((button) =>
          button._tag === "Button" && button.value ? [{ label: button.label, key: button.id + "." + button.value }] : []
        )
        const links = actions.flatMap((button) => button._tag === "LinkButton" ? [button.label + " " + button.url] : [])
        const parts: Array<string> = content.markdown.trim().match(/[\s\S]{1,500}/gu) ?? []
        for (const link of links) {
          if (link.length > 1024) continue
          const last = parts.length - 1
          if (last >= 0 && parts[last].length + link.length < 1024) parts[last] += "\n" + link
          else parts.push(link)
        }
        let id = ""

        for (const [index, part] of parts.entries()) {
          const summary = part.trim()
          if (!summary) continue

          const interaction = notification && index === 0 ?
            { command: "open" } :
            choices.length && index === parts.length - 1 ?
            { command: "press", choices } :
            { command: "ask" }

          const alert = yield* Schema.decodeUnknownEffect(Alert)({
            category,
            title: "Tide · " + category,
            summary,
            urgency: "normal",
            dedupe: index ? dedupe + "." + index : dedupe,
            ...(thread.id !== "inbox" && (!notification || index === 0) && { interaction })
          })

          id = (yield* inbox.send(alert)).id
        }

        return { thread, id, timestamp: yield* DateTime.now }
      },
      Effect.mapError((error) =>
        error instanceof ChatError ? error : new ChatError({
          platform: "telegram",
          op: "post",
          reason: new Transport({ retry: "uncertain" })
        })
      )
    )

    return Messenger.of({ post, edit: (thread, _id, content) => post(thread, content).pipe(Effect.asVoid) })
  })
}
