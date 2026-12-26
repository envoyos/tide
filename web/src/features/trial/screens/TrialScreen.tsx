/**
 * The trial workspace screen.
 * @stability unstable
 * @since 0.0.1
 */
import { trialAccounts } from "@envoyos/tide-domain/trial/Fixtures"
import type { Change, Draft } from "@envoyos/tide-domain/trial/Workspace"
import { Button } from "@envoyos/tide-ui/button"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { NativeSelect } from "@envoyos/tide-ui/native-select"
import { Lockup } from "@envoyos/tide-ui/tide/logo"
import {
  BookMarkedIcon,
  CalendarDaysIcon,
  ChartNoAxesCombinedIcon,
  HouseIcon,
  InboxIcon,
  LibraryIcon,
  PenLineIcon,
  PlusIcon,
  UsersIcon
} from "lucide-react"
import { useState } from "react"

import { Page } from "../../../components/layout/Page.tsx"
import { browserZone } from "../../../lib/browserZone.ts"
import { DraftEditor, type TrialProps } from "../components/DraftEditor.tsx"
import { Directory, Growth } from "../components/Examples.tsx"

const views = [
  ["Home", HouseIcon],
  ["Suggestions", InboxIcon],
  ["Drafts", PenLineIcon],
  ["Calendar", CalendarDaysIcon],
  ["Growth", ChartNoAxesCombinedIcon],
  ["People", UsersIcon],
  ["Library", LibraryIcon],
  ["Memory", BookMarkedIcon]
] as const

/**
 * Shows the trial workspace for fictional accounts. It has no owner router, saved route or browser cache, and drops all
 * local state when the workspace or its write access changes.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
export function TrialScreen(props: TrialProps) {
  return <TrialWorkspace key={`${props.workspace.id}-${props.workspace.writable}`} {...props} />
}

function TrialWorkspace(props: TrialProps) {
  const { workspace, busy, error, reconnecting } = props
  const { writable } = workspace
  const format = useFormat()

  const [account, setAccount] = useState<typeof trialAccounts[number]>(trialAccounts[0])
  const [section, setSection] = useState<typeof views[number][0]>("Home")
  const [editing, setEditing] = useState<typeof Draft.Type>()

  const drafts = workspace.drafts.filter((draft) => draft.account === account.key).reverse()
  const planned = drafts.filter((draft) => draft.scheduledAt !== null)
    .sort((a, b) => (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0))
  const calendar = section === "Calendar"
  const home = section === "Home"
  const shown = calendar ? planned : home ? drafts.slice(0, 3) : drafts
  const full = workspace.drafts.length >= 80

  const create = (text: string) =>
    setEditing({ id: crypto.randomUUID(), account: account.key, text, scheduledAt: null })

  const close = (change?: typeof Change.Type) => {
    setEditing(undefined)
    if (change?.action === "save" && !home && !(calendar && change.draft.scheduledAt !== null)) {
      setSection("Drafts")
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-divider px-4 py-3">
        <Lockup />
        <span title={workspace.id} className="rounded-full bg-field px-3 py-1 text-sm font-semibold">
          Trial {workspace.id.slice(0, 8)}
          {!writable && ", read only"}
        </span>
        <p className="text-sm text-fg-muted md:ml-auto">
          Fictional accounts. <span className="inline-block">Expires {format.dateTime(workspace.expires)}.</span>
        </p>
        <p role="status" className="text-sm text-fg-muted empty:hidden">{reconnecting && "Reconnecting…"}</p>
      </header>
      <div className="md:grid md:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="border-b border-divider px-4 py-3 md:min-h-[calc(100dvh-4rem)] md:border-r md:border-b-0 md:py-5">
          <NativeSelect
            aria-label="Trial account"
            value={account.key}
            onChange={(event) => {
              const selected = trialAccounts.find((item) => item.key === event.currentTarget.value)
              if (selected) setAccount(selected)
            }}
          >
            {trialAccounts.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
          </NativeSelect>
          <nav
            aria-label="Trial views"
            className="-mx-2 mt-2 grid grid-cols-4 gap-y-1 sm:grid-cols-8 md:mx-0 md:flex md:flex-col md:items-start md:gap-0"
          >
            {views.map(([label, Icon]) => (
              <button
                key={label}
                type="button"
                aria-current={section === label ? "page" : undefined}
                onClick={() => setSection(label)}
                className="flex h-12 flex-col items-center justify-center gap-1 rounded-md text-xs outline-none focus-ring hover:bg-hover aria-[current=page]:bg-field aria-[current=page]:font-bold md:h-11 md:flex-row md:gap-4 md:rounded-full md:px-3 md:text-[18px]"
              >
                <Icon aria-hidden="true" className="size-5 md:size-6" />
                {label}
              </button>
            ))}
          </nav>
        </aside>
        <main className="min-w-0">
          <Page
            width="fill"
            title={section}
            sub={account.name}
            actions={writable && (
              <Button shape="pill" disabled={busy || full} onClick={() => create("")}>
                <PlusIcon aria-hidden="true" />New draft
              </Button>
            )}
          >
            {!editing && error && <p role="alert" className="text-danger-fg">{error}</p>}
            {writable && full && (
              <p role="status">This trial has 80 drafts. Delete a draft to make room for another.</p>
            )}
            {home && (
              <dl className="grid grid-cols-3 rounded-2xl bg-field px-2 py-4 text-center">
                {[
                  ["Followers", format.number(account.followers)],
                  ["Drafts", drafts.length],
                  ["On calendar", planned.length]
                ].map(([label, count]) => (
                  <div key={label} className="flex flex-col-reverse justify-end gap-1">
                    <dt className="text-sm text-fg-muted">{label}</dt>
                    <dd className="text-2xl font-semibold tabular-nums">{count}</dd>
                  </div>
                ))}
              </dl>
            )}
            {(home || section === "Suggestions") && (
              <section className="grid gap-3">
                {home && <h2 className="text-lg font-bold">Suggested post</h2>}
                {account.suggestions.slice(0, home ? 1 : undefined).map((text) => (
                  <article key={text} className="grid justify-items-start gap-4 rounded-2xl border border-divider p-4">
                    <p className="leading-relaxed">{text}</p>
                    {writable && (
                      <Button variant="secondary" shape="pill" disabled={busy || full} onClick={() => create(text)}>
                        <PenLineIcon aria-hidden="true" />Use as draft
                      </Button>
                    )}
                  </article>
                ))}
              </section>
            )}
            {(home || section === "Drafts" || calendar) && (
              <section>
                {home && (
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Saved drafts</h2>
                    {drafts.length > shown.length &&
                      <Button size="sm" variant="ghost" onClick={() => setSection("Drafts")}>See all</Button>}
                  </div>
                )}
                {calendar && (
                  <p className="text-sm text-fg-muted">
                    Your trial agenda in {browserZone()}. Nothing will be published.
                  </p>
                )}
                {!shown.length && (
                  <p className="py-4 text-fg-muted">
                    {calendar ? "No drafts on the calendar." : "No saved drafts yet."}
                    {writable && calendar && " Add a calendar time to a draft to see it here."}
                  </p>
                )}
                <ul className="divide-y divide-divider">
                  {shown.map((draft) => (
                    <li key={draft.id} className="flex items-start gap-3 py-4">
                      <div className="grid min-w-0 flex-1 gap-1">
                        <span className="text-sm text-fg-muted">
                          {draft.scheduledAt === null ? "Unscheduled" : format.dateTime(draft.scheduledAt)}
                        </span>
                        <p className="whitespace-pre-wrap wrap-anywhere">{draft.text}</p>
                      </div>
                      {writable && (
                        <Button
                          variant="outline"
                          shape="pill"
                          size="sm"
                          disabled={busy}
                          onClick={() => setEditing(draft)}
                        >
                          Edit
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {section === "Growth" && <Growth account={account} />}
            {(section === "People" || section === "Library") &&
              <Directory key={section + account.key} account={account} section={section} />}
            {section === "Memory" && (
              <ul className="grid gap-3">
                {account.memories.map((note) => (
                  <li key={note} className="flex items-start gap-3 rounded-2xl border border-divider p-4">
                    <BookMarkedIcon aria-hidden="true" className="size-5 shrink-0 text-accent-700" />
                    {note}
                  </li>
                ))}
              </ul>
            )}
          </Page>
        </main>
      </div>
      {writable && editing &&
        <DraftEditor {...props} account={account.name} draft={editing} close={close} />}
    </div>
  )
}
