/**
 * Settings, Extension: setting the extension up, capture health, and how long captures are kept.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { type AccountCaptureHealth, CaptureHealth } from "@envoyos/tide-domain/capture/CaptureHealth"
import type { Rebuild } from "@envoyos/tide-domain/capture/Rebuild"
import { AccountId } from "@envoyos/tide-domain/Ids"
import type { Settings } from "@envoyos/tide-domain/settings/Settings"
import { Badge } from "@envoyos/tide-ui/badge"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { ArchiveIcon, Trash2Icon } from "@envoyos/tide-ui/icons"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@envoyos/tide-ui/select"
import { AccountAvatar } from "@envoyos/tide-ui/tide/account-avatar"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo, useState } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { settingsAtom } from "../../../atoms/settings.ts"
import { useAccountRef } from "../../../hooks/useAccountRef.ts"
import { useNow } from "../../../hooks/useNow.ts"
import { appName } from "../../../lib/session/identity.ts"
import { captureHealthAtom, rebuildsAtom } from "../atoms/settings.ts"
import { CaptureDrift } from "../components/CaptureDrift.tsx"
import { ConfirmDialog } from "../components/ConfirmDialog.tsx"
import { ExtensionConnection } from "../components/ExtensionConnection.tsx"
import { Loaded } from "../components/Loaded.tsx"
import { RebuildControls } from "../components/RebuildControls.tsx"
import { RebuildRow } from "../components/RebuildRow.tsx"
import { useSettingsChange } from "../hooks/useSettingsChange.ts"
import { retentionLossWords, RETENTIONS, retentionShortens, retentionWords } from "../model/captures.ts"
import { SAMPLE_SETTINGS } from "../model/sampleSettings.ts"
import { agoWords } from "../model/words.ts"

const RAW = <ArchiveIcon />
const DAY = 24 * 3_600_000
const TRASH = <Trash2Icon />

const SAMPLE = new CaptureHealth({
  accounts: [1, 2].map((n) => ({
    accountId: AccountId.make(`account_01jf8zq3m27ab8c4d5e6f7g8h${n}`),
    lastCaptureAt: DateTime.nowUnsafe(),
    captures: 12,
    failing: []
  })),
  failed: 0,
  unattributed: 0
})

const SAMPLE_REBUILDS: ReadonlyArray<Rebuild> = []

/**
 * The extension: whether this browser's is connected, how capture goes for each account, and what is kept.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function ExtensionScreen() {
  return (
    <>
      <SettingsSection title="Connection" description="Sends what X shows you to your own server. It never posts.">
        <ExtensionConnection />
      </SettingsSection>
      <SettingsSection
        title="Captures"
        description="When each account last sent something."
      >
        <Loaded atom={captureHealthAtom} sample={SAMPLE} what="capture health">{renderHealth}</Loaded>
      </SettingsSection>
      <SettingsSection
        title="Storage"
        description={`Kept captures let ${appName} rebuild your history.`}
      >
        <Loaded atom={settingsAtom} sample={SAMPLE_SETTINGS} what="how long captures are kept">
          {renderRetention}
        </Loaded>
        <Loaded atom={rebuildsAtom} sample={SAMPLE_REBUILDS} what="rebuilds">{renderRebuilds}</Loaded>
      </SettingsSection>
    </>
  )
}

function renderRetention(saved: Settings) {
  return <RetentionRow saved={saved} />
}

function RetentionRow({ saved }: { readonly saved: Settings }) {
  const { change, settings } = useSettingsChange(saved)
  // The days asked about stay while the dialog closes, so its words don't blank out mid-animation.
  const [asked, setAsked] = useState({ days: 30, open: false })

  const pick = useCallback((value: string | null) => {
    if (value === null) return

    const days = value === "forever" ? null : Number(value)
    if (days === settings.captureRetentionDays) return

    // A shorter retention deletes captures at the next sweep, so it waits for a yes.
    if (days !== null && retentionShortens(settings.captureRetentionDays, days)) setAsked({ days, open: true })
    else void change({ captureRetentionDays: days })
  }, [change, settings.captureRetentionDays])

  const closeConfirm = useCallback((open: boolean) => {
    if (!open) setAsked((before) => ({ ...before, open: false }))
  }, [])

  const confirm = useCallback(() =>
    change({ captureRetentionDays: asked.days }).then(() => {
      setAsked((before) => ({ ...before, open: false }))
    }), [asked.days, change])

  return (
    <SettingsRow
      icon={RAW}
      title="Keep captures"
      description={settings.captureRetentionDays === null ? undefined : "Older ones are deleted. Your history stays."}
    >
      <Select
        value={settings.captureRetentionDays === null ? "forever" : String(settings.captureRetentionDays)}
        onValueChange={pick}
      >
        <SelectTrigger size="sm" aria-label="Keep captures" className="w-[140px]">
          {retentionWords(settings.captureRetentionDays)}
        </SelectTrigger>
        <SelectContent>
          {RETENTIONS.map((each) => (
            <SelectItem key={each.label} value={each.days === null ? "forever" : String(each.days)}>
              {each.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ConfirmDialog
        open={asked.open}
        onOpenChange={closeConfirm}
        icon={TRASH}
        title={`Keep captures for ${retentionWords(asked.days).toLowerCase()}?`}
        description={retentionLossWords(asked.days)}
        action="Delete older captures"
        onConfirm={confirm}
      />
    </SettingsRow>
  )
}

// The newest run stays in view: it is the one running, or the trial whose report says whether to go on.
function renderRebuilds(rebuilds: ReadonlyArray<Rebuild>) {
  const current = rebuilds.slice(0, 1)
  const past = rebuilds.slice(1)

  return (
    <>
      <RebuildControls rebuilds={rebuilds} />
      {current.map((rebuild) => <RebuildRow key={rebuild.id} rebuild={rebuild} />)}
      {past.length === 0 ?
        null :
        (
          <Collapsible>
            <CollapsibleTrigger className="text-sm">Earlier runs</CollapsibleTrigger>
            <CollapsiblePanel>
              {past.map((rebuild) => <RebuildRow key={rebuild.id} rebuild={rebuild} />)}
            </CollapsiblePanel>
          </Collapsible>
        )}
    </>
  )
}

function renderHealth(health: CaptureHealth) {
  return <HealthRows health={health} />
}

function HealthRows({ health }: { readonly health: CaptureHealth }) {
  const accounts = useAtomValue(accountsAtom)
  const now = useNow(60_000)
  const byId = useMemo(
    () => new Map((AsyncResult.isSuccess(accounts) ? accounts.value : []).map((account) => [account.id, account])),
    [accounts]
  )

  if (health.accounts.length === 0) {
    return (
      <p className="py-5 text-[14px] text-fg-muted">
        Open X with the extension connected. Your account shows up here.
      </p>
    )
  }

  return (
    <>
      {health.accounts.map((each) => {
        const account = byId.get(each.accountId)

        return account === undefined
          ? null
          : <HealthRow key={each.accountId} account={account} health={each} now={now} />
      })}
      <Unread health={health} now={now} />
    </>
  )
}

// What went unread, in one place and closed: nothing here needs the owner, it says what an update has to fix.
function Unread({ health, now }: { readonly health: CaptureHealth; readonly now: number }) {
  const counts = [
    health.failed === 0 ? null : `${health.failed} not read yet`,
    health.partial === 0 ? null : `${health.partial} read in part`,
    health.quarantined === 0 ? null : `${health.quarantined} kept for a newer version`,
    health.unattributed === 0 ? null : `${health.unattributed} from an X account you haven't added`
  ].filter((part) => part !== null)

  if (counts.length + health.drift.length + health.unknown.length === 0) return null

  return (
    <Collapsible className="py-1">
      <CollapsibleTrigger className="text-sm">What {appName} couldn't read</CollapsibleTrigger>
      <CollapsiblePanel>
        {counts.length === 0 ?
          null :
          <p className="pt-2 text-sm leading-5 text-fg-muted">{`${counts.join(", ")}.`}</p>}
        <CaptureDrift drift={health.drift} unknown={health.unknown} now={now} />
      </CollapsiblePanel>
    </Collapsible>
  )
}

function HealthRow({ account, health, now }: {
  readonly account: Account
  readonly health: AccountCaptureHealth
  readonly now: number
}) {
  const ref = useAccountRef(account)
  const format = useFormat()
  const avatar = useMemo(() => <AccountAvatar account={ref} size="md" />, [ref])
  const last = health.lastCaptureAt === null ? null : DateTime.toDateUtc(health.lastCaptureAt)
  const stale = last !== null && now - last.getTime() > DAY
  const description = last === null ?
    "Nothing yet. Open X signed in as this account." :
    `Last sent ${agoWords(last, new Date(now), format)}, ${health.captures} this week.`

  return (
    <SettingsRow
      media={avatar}
      title={
        <>
          <span className="truncate">@{account.handle}</span>
          {last === null ?
            <Badge tone="neutral" size="sm">Waiting</Badge> :
            stale ?
            <Badge tone="paused" size="sm">Stale</Badge> :
            health.failing.length > 0 ?
            <Badge tone="paused" size="sm">Some unread</Badge> :
            <Badge tone="live" size="sm">Healthy</Badge>}
        </>
      }
      description={description}
    />
  )
}
