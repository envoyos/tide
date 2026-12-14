import * as Config from "effect/Config"

/** @internal */
export const schedulesEnabled = Config.Boolean("TIDE_SCHEDULES_ENABLED").pipe(Config.withDefault(true))
