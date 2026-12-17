import { DropMark } from "@envoyos/tide-ui/tide/logo"

import { accountUrl, loginUrl } from "../lib/api/origins.ts"
import { appName } from "../lib/identity.ts"
import { rememberRoute } from "../lib/returnRoute.ts"

export function Access({ reason = "signedOut" }: { reason?: "outdated" | "guest" | "unavailable" | "signedOut" }) {
  const action = reason === "outdated" ?
    { href: location.href, message: "Tide was updated.", label: "Reload" } :
    reason === "guest"
    ? { href: accountUrl, message: "This account has no active Tide invitation.", label: "Switch account" }
    : reason === "unavailable"
    ? { href: location.href, message: "We couldn’t reach your workspace.", label: "Try again" }
    : {
      href: loginUrl,
      message: null,
      label: import.meta.env.DEV && location.hostname === "localhost"
        ? `Preview ${appName}`
        : "Sign in with your account"
    }

  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-5 p-6 text-center">
      <DropMark size={40} />
      <h1 className="text-2xl font-bold">{appName}</h1>
      {action.message && <p className="text-sm text-fg-muted">{action.message}</p>}
      <a className="rounded-full bg-fg px-5 py-2 text-bg focus-ring" href={action.href} onClick={rememberRoute}>
        {action.label}
      </a>
    </main>
  )
}
