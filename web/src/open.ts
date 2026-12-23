import { ContractVersion } from "@envoyos/tide-domain/ContractVersion"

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

void import("./client.tsx").then(({ openWorkspace }) => openWorkspace(url, pending))
