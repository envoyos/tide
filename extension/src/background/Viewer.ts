// The X account signed in, from X's `twid` cookie: its value is `u=<user id>`, URL-encoded (`u%3D…`). The cookie holds
// only the account's id; it is read fresh for each record, so switching accounts is attributed at once. The cookie is
// the browser's, not the tab's: a tab still showing the account signed in before shows that account's handle, so a
// page's handle is kept only when the page was opened as the account the cookie names now (`handleFor`).

/** The X user id in a `twid` cookie's value, or `null` when there is none (signed out). */
export const viewerIdOf = (twid: string | undefined): string | null => {
  if (twid === undefined) return null
  let value: string
  try {
    value = decodeURIComponent(twid)
  } catch {
    return null
  }
  return value.replace(/^"|"$/g, "").match(/^u=(\d{1,20})$/)?.[1] ?? null
}

/** The `twid` value in a `document.cookie` string, if there is one. */
export const twidOf = (cookies: string): string | undefined =>
  cookies.split(";").map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith("twid="))?.slice(5)

/**
 * The handle a page showed, kept for records stamped as `viewerId` only when the page was opened as that same account
 * (`pageViewerId`); otherwise the handle may be another account's, and none is kept.
 */
export const handleFor = (
  viewerHandle: string | undefined,
  pageViewerId: string | null,
  viewerId: string | null
): string | undefined => viewerId !== null && pageViewerId === viewerId ? viewerHandle : undefined
