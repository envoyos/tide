// The page's server in browser tests; see `commands/serve.ts`.
import { commands } from "vitest/browser"
import type { Answer } from "./commands/serve.ts"

declare module "vitest/browser" {
  interface BrowserCommands {
    serve: (path: string, answers: ReadonlyArray<Answer>) => Promise<void>
    answered: (path: string) => Promise<number>
  }
}

/** Answers the page's requests to `path` with `answers` in order, then the last one again. */
export const serve = (path: string, ...answers: ReadonlyArray<Answer>) => commands.serve(path, answers)

/** How many requests to `path` were answered since `serve`. */
export const answered = (path: string) => commands.answered(path)
