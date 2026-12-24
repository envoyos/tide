/**
 * When a trial editor may close after its change was sent.
 * @stability unstable
 * @since 0.0.1
 */
import type { Change, Workspace } from "@envoyos/tide-domain/trial/Workspace"

/**
 * Checks that the workspace, past `revision`, now holds the editor's own change. A refresh after a conflict can also
 * advance the revision, so only dismiss an editor for its own change.
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export function confirmed(workspace: typeof Workspace.Type, revision: number, change: typeof Change.Type): boolean {
  if (workspace.revision <= revision) return false
  if (change.action === "remove") return !workspace.drafts.some((draft) => draft.id === change.id)

  const sent = change.draft
  return workspace.drafts.some((draft) =>
    draft.id === sent.id && draft.account === sent.account && draft.text === sent.text &&
    draft.scheduledAt === sent.scheduledAt
  )
}
