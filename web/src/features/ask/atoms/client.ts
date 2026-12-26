/**
 * The typed client for Ask, apart from Tide's so its schemas load with the first Ask screen instead of at startup.
 * @stability unstable
 * @since 0.1.0
 */
import { AskOnlyApi } from "@envoyos/tide-domain/AskOnlyApi"
import * as AtomHttpApi from "effect/reactivity/AtomHttpApi"

import { transport } from "../../../lib/api/client.ts"

/**
 * The atom client for Ask, over the same connection as `TideApiClient`.
 * @stability unstable
 * @category services
 * @since 0.1.0
 */
export class AskClient
  extends AtomHttpApi.Service<AskClient>()("@envoyos/tide-web/AskClient", { api: AskOnlyApi, ...transport })
{}
