import type { Change, Workspace } from "@envoyos/tide-domain/trial/Workspace"

/** A refresh after a conflict can also advance the revision. Only dismiss an editor for its own change. */
export function confirmed(workspace: typeof Workspace.Type, revision: number, change: typeof Change.Type): boolean {
  if (workspace.revision <= revision) return false
  if (change.action === "remove") return !workspace.drafts.some((draft) => draft.id === change.id)

  const sent = change.draft
  return workspace.drafts.some((draft) =>
    draft.id === sent.id && draft.account === sent.account && draft.text === sent.text &&
    draft.scheduledAt === sent.scheduledAt
  )
}
