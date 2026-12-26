/**
 * The first script the page runs. In production it starts the bootstrap request at once, so it overlaps the app's
 * download, then opens the workspace, or says so when the app can't be downloaded.
 * @stability unstable
 * @since 0.0.1
 */
import { ContractVersion } from "@envoyos/tide-domain/ContractVersion"

import type * as Client from "./client.tsx"

// The response belongs to this document only. Preview has its own in-memory session.
const url = location.origin + "/auth/bootstrap?contract=" + ContractVersion
const pending = import.meta.env.PROD ?
  fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  }).catch(() => null) :
  undefined

// None of the app's code is here yet when its download fails, so the notice is plain DOM.
const showFailure = () => {
  const notice = document.createElement("main")
  notice.className = "grid min-h-dvh place-content-center justify-items-center gap-5 p-6 text-center"

  const message = document.createElement("p")
  message.textContent = "This page couldn’t load. Check your connection, then reload."

  const reload = document.createElement("button")
  reload.type = "button"
  reload.className = "rounded-full bg-fg px-5 py-2 text-bg focus-ring"
  reload.textContent = "Reload"
  reload.addEventListener("click", () => location.reload())

  notice.append(message, reload)
  document.getElementById("root")!.replaceChildren(notice)
}

// EnvoyOS's recovery script shows its own notice for a failed download, and the import then resolves to nothing. It
// rejects when that script didn't download either.
import("./client.tsx").then(
  (client: typeof Client | undefined) => client?.openWorkspace(url, pending),
  showFailure
)
