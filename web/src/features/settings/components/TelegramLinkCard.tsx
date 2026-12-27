/**
 * The Telegram connection card: whether a chat is linked, a test send and the way to Console.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomRefresh, useAtomSet } from "@effect/atom-react/Hooks"
import type { TelegramLink } from "@envoyos/tide-domain/api/TelegramApi"
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { ExternalLinkIcon, MessageCircleIcon, SendIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import { Exit } from "effect"
import { useCallback, useState } from "react"
import { useEventListener } from "usehooks-ts"

import { notificationsUrl } from "../../../lib/api/origins.ts"
import { telegramLinkAtom, telegramTestAtom } from "../atoms/settings.ts"
import { Loaded } from "./Loaded.tsx"

/**
 * Shows whether a Telegram chat is linked, reading it again when the window regains focus. The shared bot is managed in
 * Console; Tide can only send a test through it.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TelegramLinkCard() {
  const refresh = useAtomRefresh(telegramLinkAtom)
  useEventListener("focus", refresh)

  return (
    <SettingsSection title="Connection">
      <Loaded atom={telegramLinkAtom} sample={null} what="your Telegram link">{renderLink}</Loaded>
    </SettingsSection>
  )
}

function renderLink(link: TelegramLink | null) {
  return <LinkRow link={link} />
}

function LinkRow({ link }: { readonly link: TelegramLink | null }) {
  const format = useFormat()

  return (
    <SettingsRow
      icon={<MessageCircleIcon />}
      title={link ? "Linked" : "Not linked"}
      stack
      description={link
        ? `Since ${format.date(link.linkedAt, { width: "long", year: "always" })}.`
        : "Link your chat in Console. Tide needs notification access for reminders and Telegram command access for replies."}
    >
      {link && <SendTest />}
      <a
        href={notificationsUrl}
        target="_blank"
        rel="noreferrer"
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {link ? "Manage in Console" : "Connect in Console"}
        <ExternalLinkIcon aria-hidden="true" />
      </a>
    </SettingsRow>
  )
}

function SendTest() {
  const test = useAtomSet(telegramTestAtom, { mode: "promiseExit" })
  const [sending, setSending] = useState(false)
  const sendTest = useCallback(() => {
    setSending(true)
    void test({}).then((exit) => {
      setSending(false)
      if (Exit.isSuccess(exit)) toast.success({ title: "Test queued", description: "Check your Telegram chat." })
      else toast.error({ title: "Couldn't send the test", description: "Check the connection in Console." })
    })
  }, [test])

  return (
    <Button variant="outline" size="sm" onClick={sendTest} disabled={sending}>
      <SendIcon aria-hidden="true" />
      {sending ? "Sending…" : "Send a test"}
    </Button>
  )
}
