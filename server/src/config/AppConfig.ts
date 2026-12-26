import * as Config from "effect/Config"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"

/**
 * Server settings, read once from the environment at startup.
 *
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export class AppConfig extends Context.Service<AppConfig, {
  readonly publicOrigin: string
  readonly seedLocalAccount: boolean
  /** Per-user limits. */
  readonly limits: {
    readonly accountsPerUser: number
  }
  readonly mcpUrl: string
}>()("@envoyos/tide-server/AppConfig") {
  static readonly layer = (publicOrigin: string, mcpUrl: string) =>
    Layer.effect(
      AppConfig,
      Effect.gen(function*() {
        const seed = yield* Config.Boolean("ENVOYOS_DEV_SEED").pipe(Config.withDefault(false))
        const accountsPerUser = yield* Config.Int("TIDE_LIMIT_ACCOUNTS_PER_USER").pipe(Config.withDefault(10))

        return {
          publicOrigin,
          seedLocalAccount: seed && /^https:\/\/tide\.os\.localhost(?::\d+)?$/.test(publicOrigin),
          limits: { accountsPerUser },
          mcpUrl
        }
      })
    )
}
