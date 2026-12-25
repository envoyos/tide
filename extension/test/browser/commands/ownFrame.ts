import type { Page } from "playwright"

/**
 * Waits until Playwright sees the running test file's own frame. Vitest finds the frame by name, and on a busy machine
 * it can still find the last file's, which goes away under the first real key or click.
 */
export const ownFrame = async (
  { page, testPath = "" }: { readonly page: Page; readonly testPath?: string | undefined }
): Promise<void> => {
  while (!page.frame("vitest-iframe")?.url().includes(encodeURIComponent(testPath))) {
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
