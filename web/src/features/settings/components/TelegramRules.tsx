/**
 * Telegram's alert rules: when it may message and which alerts it sends.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { AccountId } from "@envoyos/tide-domain/Ids"
import type { NotificationSettings, Settings } from "@envoyos/tide-domain/settings/Settings"
import { Button } from "@envoyos/tide-ui/button"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { clockValue, parseClockValue } from "@envoyos/tide-ui/format"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { ChevronDownIcon, GaugeIcon, MoonIcon, PauseIcon } from "@envoyos/tide-ui/icons"
import { NumberInput } from "@envoyos/tide-ui/number-input"
import { Switch } from "@envoyos/tide-ui/switch"
import { AccountAvatar } from "@envoyos/tide-ui/tide/account-avatar"
import { SettingsRow, SettingsSection } from "@envoyos/tide-ui/tide/settings/settings-section"
import { TimePicker } from "@envoyos/tide-ui/time-picker"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type ReactNode, useCallback, useMemo } from "react"

import { accountsAtom } from "../../../atoms/accounts.ts"
import { useAccountRef } from "../../../hooks/useAccountRef.ts"
import { useNow } from "../../../hooks/useNow.ts"
import type { SettingsChange } from "../hooks/useSettingsChange.ts"
import { ALERTS, MORE_ALERTS, pauseEnd, PAUSES } from "../model/words.ts"

const PAUSE = <PauseIcon />
const QUIET = <MoonIcon />
const CAP = <GaugeIcon />
const QUIET_DEFAULT = { from: "23:00", to: "07:00" } as const

type Change = (change: SettingsChange) => Promise<boolean>

/**
 * When Telegram may message: a pause, quiet hours and a daily cap.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TelegramTiming({ settings, onChange }: { readonly settings: Settings; readonly onChange: Change }) {
  const notifications = settings.notifications
  const format = useFormat()
  const now = useNow(60_000)
  const pausedUntil = notifications.pausedUntil === null ? null : DateTime.toDateUtc(notifications.pausedUntil)
  const paused = pausedUntil !== null && pausedUntil.getTime() > now

  const resume = useCallback(() => onChange({ notifications: { ...notifications, pausedUntil: null } }), [
    notifications,
    onChange
  ])

  const toggleQuiet = useCallback(
    (on: boolean) => onChange({ quietHours: on ? QUIET_DEFAULT : null }),
    [onChange]
  )

  const setCap = useCallback((value: number | null) => {
    if (value === null || value < 1 || value > 100 || value === notifications.dailyCap) return

    void onChange({ notifications: { ...notifications, dailyCap: Math.round(value) } })
  }, [notifications, onChange])

  return (
    <SettingsSection
      title="When"
      description="Reminders you schedule always arrive."
    >
      <SettingsRow
        icon={PAUSE}
        title="Pause alerts"
        description={paused
          ? `Paused until ${format.dateTime(pausedUntil, { weekday: true })}.`
          : undefined}
      >
        {paused ?
          <Button variant="outline" size="sm" onClick={resume}>Resume now</Button> :
          <PauseMenu notifications={notifications} onChange={onChange} now={now} />}
      </SettingsRow>
      <SettingsRow
        icon={QUIET}
        title="Quiet hours"
        stack
        description="Alerts wait until they end."
      >
        {settings.quietHours === null ? null : <QuietHoursFields settings={settings} onChange={onChange} />}
        <Switch aria-label="Quiet hours" checked={settings.quietHours !== null} onCheckedChange={toggleQuiet} />
      </SettingsRow>
      <SettingsRow icon={CAP} title="Daily alert limit">
        <NumberInput
          aria-label="Alerts a day"
          value={notifications.dailyCap}
          min={1}
          max={100}
          onValueChange={setCap}
          size="sm"
          className="w-28"
        />
      </SettingsRow>
    </SettingsSection>
  )
}

function PauseMenu({ notifications, onChange, now }: {
  readonly notifications: NotificationSettings
  readonly onChange: Change
  readonly now: number
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="outline" size="sm">
        Pause
        <ChevronDownIcon aria-hidden="true" className="text-icon" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[180px]">
        {PAUSES.map((pause) => (
          <PauseItem
            key={pause.hours}
            hours={pause.hours}
            label={pause.label}
            notifications={notifications}
            onChange={onChange}
            now={now}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function PauseItem({ hours, label, notifications, onChange, now }: {
  readonly hours: number
  readonly label: string
  readonly notifications: NotificationSettings
  readonly onChange: Change
  readonly now: number
}) {
  const pause = useCallback(
    () =>
      void onChange({
        notifications: { ...notifications, pausedUntil: DateTime.fromDateUnsafe(pauseEnd(now, hours)) }
      }),
    [hours, notifications, now, onChange]
  )

  return <DropdownMenuItem onSelect={pause}>{label}</DropdownMenuItem>
}

function QuietHoursFields({ settings, onChange }: { readonly settings: Settings; readonly onChange: Change }) {
  const hours = settings.quietHours ?? QUIET_DEFAULT

  const setFrom = useCallback((minutes: number) => {
    const from = clockValue(minutes)
    if (from !== hours.to) void onChange({ quietHours: { from, to: hours.to } })
  }, [hours.to, onChange])

  const setTo = useCallback((minutes: number) => {
    const to = clockValue(minutes)
    if (to !== hours.from) void onChange({ quietHours: { from: hours.from, to } })
  }, [hours.from, onChange])

  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] text-fg-muted">
      <TimePicker
        aria-label="Quiet from"
        value={parseClockValue(hours.from) ?? null}
        onValueChange={setFrom}
        size="sm"
        className="min-w-0 flex-1 sm:w-24"
      />
      to
      <TimePicker
        aria-label="Quiet until"
        value={parseClockValue(hours.to) ?? null}
        onValueChange={setTo}
        size="sm"
        className="min-w-0 flex-1 sm:w-24"
      />
    </span>
  )
}

/**
 * Which alerts come, each on or off, the brief's time, and the accounts that send nothing.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TelegramAlerts({ settings, onChange }: { readonly settings: Settings; readonly onChange: Change }) {
  const accounts = useAtomValue(accountsAtom)
  const notifications = settings.notifications

  const renderAlert = ({ kind, label, detail }: typeof ALERTS[number]) => {
    const Row = kind === "replyWindow" ? ReplyWindowsRow : kind === "brief" ? BriefRow : AlertRow

    return (
      <Row key={kind} kind={kind} label={label} detail={detail} notifications={notifications} onChange={onChange} />
    )
  }

  return (
    <SettingsSection title="Alerts">
      {ALERTS.map(renderAlert)}
      <Collapsible>
        <CollapsibleTrigger className="py-2 text-sm">More alerts</CollapsibleTrigger>
        <CollapsiblePanel>{MORE_ALERTS.map(renderAlert)}</CollapsiblePanel>
      </Collapsible>
      {AsyncResult.isSuccess(accounts) && accounts.value.length > 0 ?
        (
          <div className="grid gap-1 pt-3.5">
            <h3 className="text-[13px] leading-[18px] font-medium text-fg-muted">From these accounts</h3>
            {accounts.value.map((account) => (
              <MuteRow key={account.id} account={account} notifications={notifications} onChange={onChange} />
            ))}
          </div>
        ) :
        null}
    </SettingsSection>
  )
}

interface AlertRowProps {
  readonly kind: keyof NotificationSettings["alerts"]
  readonly label: string
  readonly detail: string | undefined
  readonly notifications: NotificationSettings
  readonly onChange: Change
  /** A control beside the switch: the brief's time. */
  readonly children?: ReactNode
}

function AlertRow({ kind, label, detail, notifications, onChange, children }: AlertRowProps) {
  const toggle = useCallback(
    (on: boolean) =>
      void onChange({ notifications: { ...notifications, alerts: { ...notifications.alerts, [kind]: on } } }),
    [kind, notifications, onChange]
  )

  return (
    <SettingsRow title={label} description={detail}>
      {children}
      <Switch aria-label={label} checked={notifications.alerts[kind]} onCheckedChange={toggle} />
    </SettingsRow>
  )
}

function BriefRow(props: AlertRowProps) {
  const { notifications, onChange } = props
  const setBriefAt = useCallback((minutes: number) => {
    void onChange({ notifications: { ...notifications, briefAt: clockValue(minutes) } })
  }, [notifications, onChange])

  return (
    <AlertRow {...props}>
      {notifications.alerts.brief ?
        (
          <TimePicker
            aria-label="Brief time"
            value={parseClockValue(notifications.briefAt) ?? null}
            onValueChange={setBriefAt}
            size="sm"
            className="w-24"
          />
        ) :
        null}
    </AlertRow>
  )
}

// Reply windows are one switch: pings off stops windows before any model is asked, and the alert off would hold the
// ping after the drafts were paid for, so both follow it.
function ReplyWindowsRow({ label, detail, notifications, onChange }: AlertRowProps) {
  const on = notifications.alerts.replyWindow && notifications.pings.on
  const toggle = useCallback(
    (next: boolean) =>
      void onChange({
        notifications: {
          ...notifications,
          alerts: { ...notifications.alerts, replyWindow: next },
          pings: { ...notifications.pings, on: next }
        }
      }),
    [notifications, onChange]
  )

  const setPerDay = useCallback((value: number | null) => {
    if (value === null || value < 0 || value > 20 || value === notifications.pings.perDay) return

    void onChange({ notifications: { ...notifications, pings: { ...notifications.pings, perDay: Math.round(value) } } })
  }, [notifications, onChange])

  return (
    <SettingsRow title={label} description={on ? "Most per day." : detail}>
      {on ?
        (
          <NumberInput
            aria-label="Reply windows a day"
            value={notifications.pings.perDay}
            min={0}
            max={20}
            onValueChange={setPerDay}
            size="sm"
            className="w-28"
          />
        ) :
        null}
      <Switch aria-label={label} checked={on} onCheckedChange={toggle} />
    </SettingsRow>
  )
}

function MuteRow({ account, notifications, onChange }: {
  readonly account: Parameters<typeof useAccountRef>[0]
  readonly notifications: NotificationSettings
  readonly onChange: Change
}) {
  const ref = useAccountRef(account)
  const avatar = useMemo(() => <AccountAvatar account={ref} size="sm" />, [ref])
  const muted = notifications.mutedAccounts.includes(account.id)

  const toggle = useCallback((on: boolean) => {
    const others = notifications.mutedAccounts.filter((id): id is AccountId => id !== account.id)
    void onChange({ notifications: { ...notifications, mutedAccounts: on ? others : [...others, account.id] } })
  }, [account.id, notifications, onChange])

  return (
    <SettingsRow media={avatar} title={`@${account.handle}`} description={muted ? "Muted" : undefined}>
      <Switch aria-label={`Alerts from @${account.handle}`} checked={!muted} onCheckedChange={toggle} />
    </SettingsRow>
  )
}
