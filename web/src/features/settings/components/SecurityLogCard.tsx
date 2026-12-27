/**
 * The security log card, loaded a page at a time.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import { AuditEvent, type AuditEventKind } from "@envoyos/tide-domain/audit/AuditEvent"
import { AuditEventId } from "@envoyos/tide-domain/Ids"
import { Button } from "@envoyos/tide-ui/button"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { AtSignIcon, BadgeCheckIcon, MonitorSmartphoneIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type ReactNode, useCallback, useState } from "react"

import { securityLogAtom } from "../atoms/settings.ts"
import { Loaded } from "./Loaded.tsx"

const DEVICE = <MonitorSmartphoneIcon />
const VERIFIED = <BadgeCheckIcon />
const ACCOUNT = <AtSignIcon />

const ICONS: Readonly<Record<AuditEventKind, ReactNode>> = {
  deviceCreated: DEVICE,
  deviceRenamed: DEVICE,
  deviceRevoked: DEVICE,
  accountVerified: VERIFIED,
  accountDeleted: ACCOUNT
}

const SAMPLE = {
  items: [1, 2, 3].map((n) =>
    new AuditEvent({
      id: AuditEventId.make(`audit_01jf8zq3m27ab8c4d5e6f7g8h${n}`),
      kind: "accountVerified",
      summary: "Something that happened to your account",
      from: "A browser",
      at: DateTime.makeUnsafe(0)
    })
  ),
  nextPageToken: null
}

/**
 * The security log, newest first: devices and X accounts, 20 at a time.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function SecurityLogCard() {
  const [pages, setPages] = useState<ReadonlyArray<string>>([""])
  const more = useCallback(
    (token: string) => setPages((loaded) => loaded.includes(token) ? loaded : [...loaded, token]),
    []
  )

  return (
    <SettingsSection title="Security log">
      {pages.map((token, index) => (
        <LogPage
          key={token}
          token={token}
          last={index === pages.length - 1}
          onMore={more}
        />
      ))}
    </SettingsSection>
  )
}

function LogPage({ token, last, onMore }: {
  readonly token: string
  readonly last: boolean
  readonly onMore: (token: string) => void
}) {
  const atom = securityLogAtom(token)
  const result = useAtomValue(atom)
  const next = AsyncResult.isSuccess(result) ? result.value.nextPageToken : null

  const showMore = useCallback(() => {
    if (next !== null) onMore(next)
  }, [next, onMore])

  return (
    <>
      <Loaded atom={atom} sample={SAMPLE} what="the security log">{renderEvents}</Loaded>
      {last && next !== null ?
        (
          <div className="flex justify-center py-3">
            <Button variant="ghost" size="sm" onClick={showMore}>Show older</Button>
          </div>
        ) :
        null}
    </>
  )
}

function renderEvents(page: { readonly items: ReadonlyArray<AuditEvent> }) {
  if (page.items.length === 0) return <p className="py-5 text-[14px] text-fg-muted">Nothing yet.</p>

  return page.items.map((event) => <EventRow key={event.id} event={event} />)
}

function EventRow({ event }: { readonly event: AuditEvent }) {
  const format = useFormat()

  return (
    <SettingsRow
      icon={ICONS[event.kind]}
      title={event.summary}
      description={`${event.from === "" ? "" : `From ${event.from}, `}${
        format.dateTime(DateTime.toEpochMillis(event.at), { year: "always" })
      }`}
    />
  )
}
