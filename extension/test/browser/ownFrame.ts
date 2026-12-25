import { beforeAll } from "@effect/vitest"
import { commands } from "vitest/browser"
import type { ownFrame } from "./commands/ownFrame.ts"

declare module "vitest/browser" {
  interface BrowserCommands {
    ownFrame: () => ReturnType<typeof ownFrame>
  }
}

beforeAll(() => commands.ownFrame())
