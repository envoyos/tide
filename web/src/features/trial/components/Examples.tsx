/**
 * Fixed example screens for the trial, built from fictional accounts.
 * @stability unstable
 * @since 0.0.1
 */
import type { trialAccounts } from "@envoyos/tide-domain/trial/Fixtures"
import { numbers } from "@envoyos/tide-ui/format"
import { HeartIcon } from "@envoyos/tide-ui/icons"
import { Input } from "@envoyos/tide-ui/input"
import { useState } from "react"

type Account = typeof trialAccounts[number]

/**
 * Shows People or Library for the selected fictional account, searched in the browser without the owner's search
 * client. A blank search lists everything.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Directory({ section, account }: {
  readonly section: "Library" | "People"
  readonly account: Account
}) {
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()

  const people = section === "People"
  const results = account.posts.filter((post) =>
    [post.name, "@" + post.handle, people ? post.bio : post.text].some((value) => value.toLowerCase().includes(needle))
  )

  return (
    <>
      <Input
        type="search"
        aria-label={`Search ${section}`}
        placeholder={people ? "Search names, handles or bios" : "Search saved posts"}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <p role="status" className={results.length ? "sr-only" : "text-fg-muted"}>
        {results.length ? `${results.length} results` : `No matches in ${account.name}.`}
      </p>
      <ul className="divide-y divide-divider">
        {results.map((post) => (
          <li key={post.handle} className="flex items-start gap-3 py-4 first:pt-0">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-field font-semibold"
            >
              {post.name[0]}
            </span>
            <div>
              <strong>{post.name}</strong> <span className="text-sm text-fg-muted">@{post.handle}</span>
              <p className="mt-1">{people ? post.bio : post.text}</p>
              {!people && (
                <span className="mt-2 flex items-center gap-1 text-sm text-fg-muted">
                  <HeartIcon aria-hidden="true" className="size-3.5" />
                  {post.likes} likes
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

/**
 * Shows the fictional account's followers and its new followers by day. The example week is fixed, so dates and figures
 * never depend on a real account.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function Growth({ account }: { readonly account: Account }) {
  const peak = Math.max(...account.gains)

  return (
    <section className="rounded-2xl border border-divider p-5">
      <h2 className="text-sm font-medium text-fg-muted">Followers</h2>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <strong className="text-3xl tabular-nums">{numbers.number(account.followers)}</strong>
        <span className="text-sm text-accent-700">
          +{account.gains.reduce((sum, gain) => sum + gain, 0)} in the sample week
        </span>
      </p>
      <figure className="mt-6">
        <figcaption className="font-semibold">New followers by day</figcaption>
        <ol className="mt-3 flex gap-1">
          {account.gains.map((value, index) => (
            <li key={days[index]} className="grid min-w-0 flex-1 justify-items-center gap-2 text-sm tabular-nums">
              <div aria-hidden="true" className="flex h-32 w-2/3 max-w-12 items-end">
                <div className="w-full rounded-t-md bg-accent-solid" style={{ height: `${100 * value / peak}%` }} />
              </div>
              <span className="text-fg-muted">{days[index]}</span>
              <strong>{value}</strong>
            </li>
          ))}
        </ol>
      </figure>
    </section>
  )
}
