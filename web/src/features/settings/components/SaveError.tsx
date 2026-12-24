/**
 * The inline error for an autosaved field.
 * @stability unstable
 * @since 0.0.1
 */
import { Button } from "@envoyos/tide-ui/button"

/**
 * Shows why the last save failed, with a retry button, or nothing while saves succeed.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function SaveError(
  { problem, retry }: { readonly problem: string | null; readonly retry: () => void }
) {
  if (problem) {
    return (
      <span role="alert" className="flex flex-wrap items-center gap-1 text-[13px] text-danger-fg">
        {problem}
        <Button size="sm" variant="ghost" onClick={retry}>Retry</Button>
      </span>
    )
  }

  return null
}
