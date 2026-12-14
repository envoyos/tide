import { useAtomRefresh, useAtomSet } from "@effect/atom-react/Hooks"
import type { TelegramLink } from "@envoyos/tide-domain/api/TelegramApi"
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { toast } from "@envoyos/tide-ui/toast"
import { format } from "date-fns"
import { DateTime, Exit } from "effect"
import { ExternalLinkIcon, MessageCircleIcon, SendIcon } from "lucide-react"
import { useCallback } from "react"
import { useEventListener } from "usehooks-ts"

import { notificationsUrl } from "../../../lib/api/origins.ts"
import { telegramLinkAtom, telegramTestAtom } from "../atoms/settings.ts"
import { Loaded } from "./Loaded.tsx"

/** Manage the shared bot in Console. Tide can only test its own delivery. */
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
  return (
    <SettingsRow
      icon={<MessageCircleIcon />}
      title={link ? link.name ? `Linked to ${link.name}` : "Linked" : "Not linked"}
      stack
      description={link
        ? `Since ${format(DateTime.toDateUtc(link.linkedAt), "d MMMM yyyy")}.`
        : "Connect Telegram in Console to receive messages from Tide."}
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
  const sendTest = useCallback(() => {
    void test({}).then((exit) => {
      if (Exit.isSuccess(exit)) toast.success({ title: "Test queued", description: "Check your Telegram chat." })
      else toast.error({ title: "Couldn't send the test", description: "Check the connection in Console." })
    })
  }, [test])

  return (
    <Button variant="outline" size="sm" onClick={sendTest}>
      <SendIcon aria-hidden="true" />
      Send a test
    </Button>
  )
}
