import { toast } from "@envoyos/tide-ui/toast"

/**
 * Copies text for a demo and resolves to whether it landed, so the caller confirms only a real copy. On failure it shows
 * an error toast itself. The clipboard is missing on plain http, and rejects when permission or an embedding iframe
 * denies it, as in the artifact build.
 */
export function copyText(text: string): Promise<boolean> {
  return Promise.resolve()
    .then(() => navigator.clipboard.writeText(text))
    .then(
      () => true,
      () => {
        toast.error("Couldn't copy", { description: "Select the text and copy it by hand." })
        return false
      }
    )
}
