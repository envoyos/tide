import * as Config from "effect/Config"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Redacted from "effect/Redacted"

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
  readonly auditIpSalt: Redacted.Redacted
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
        const auditIpSalt = yield* Config.option(Config.Redacted("TIDE_AUDIT_IP_SALT"))
        if (Option.isNone(auditIpSalt)) {
          yield* Effect.logWarning("TIDE_AUDIT_IP_SALT is unset. Audit address hashes change on every restart.")
        }

        return {
          publicOrigin,
          seedLocalAccount: /^https:\/\/tide\.os\.localhost(?::\d+)?$/.test(publicOrigin) &&
            (yield* Config.Boolean("ENVOYOS_DEV_SEED").pipe(Config.withDefault(false))),
          auditIpSalt: Option.getOrElse(auditIpSalt, () => Redacted.make(crypto.randomUUID())),
          limits: {
            accountsPerUser: yield* Config.Int("TIDE_LIMIT_ACCOUNTS_PER_USER").pipe(Config.withDefault(10))
          },
          mcpUrl
        }
      })
    )
}
