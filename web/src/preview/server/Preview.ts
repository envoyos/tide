/**
 * The preview store as a service, so the mock API's handlers read and change the made-up world the Effect way.
 * @stability unstable
 * @since 0.0.1
 */
import * as Context from "effect/Context"

import type { PreviewStore } from "../store.ts"

/**
 * The tab's made-up world, for the mock API's handlers.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class Preview extends Context.Service<Preview, PreviewStore>()("@envoyos/tide-web/preview/Preview") {}
