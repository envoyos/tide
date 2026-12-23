import { assert, layer } from "@effect/vitest"
import { InstalledSession } from "@envoyos/runtime/Installed"
import { AccessDenied } from "@envoyos/sdk/Access"
import { InstallationId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { DeviceId } from "@envoyos/tide-domain/Ids"
import { DEFAULT_AGENT_SETTINGS } from "@envoyos/tide-domain/settings/Settings"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as TestClock from "effect/testing/TestClock"
import { randomUUID } from "node:crypto"
import { fromString, toUUID } from "typeid-js"
import { Cycles } from "../../../../src/modules/cycles/Cycles.ts"
import { LightRefresh } from "../../../../src/modules/cycles/LightRefresh.ts"
import { MissedCyclesCron } from "../../../../src/modules/cycles/MissedCycles.ts"
import { Notifications } from "../../../../src/modules/notifications/Notifications.ts"
import { UserSettings } from "../../../../src/modules/settings/UserSettings.ts"
import { Messenger } from "../../../../src/modules/telegram/Messenger.ts"
import { ownerFixture } from "../../../fixtures/Users.ts"
import { TestFeatures } from "../../../utils/TestFeatures.ts"

const LAPTOP = DeviceId.make("device_01m9d3xr80f8dr5gymwqvafe69")

layer(TestFeatures)("MissedCyclesCron", (it) => {
  for (const alert of [true, false]) {
    it.effect(`runs the fallback for the installed owner without Telegram, the alert ${alert ? "on" : "off"}`, () =>
      Effect.gen(function*() {
        const cycles = yield* Cycles
        const { user } = yield* ownerFixture
        const settings = yield* UserSettings
        const current = yield* settings.get(user.id)
        yield* settings.update(user.id, {
          quietHours: null,
          agent: { ...DEFAULT_AGENT_SETTINGS, fallbackCycle: true },
          notifications: { ...current.notifications, alerts: { ...current.notifications.alerts, missedCycle: alert } }
        })
        const first = yield* cycles.start(user.id, { deviceId: LAPTOP, client: "T3 Code 1.0" }, "chat")
        yield* cycles.finish(user.id, LAPTOP, first.cycle.id, "Talked.")
        yield* TestClock.adjust(Duration.hours(15))
        let refreshed = 0
        let sent = 0

        // The production messenger delivers to the installed owner's inbox through the session.
        yield* MissedCyclesCron.execute(user.id).pipe(
          Effect.provideService(LightRefresh, { run: () => Effect.sync(() => ++refreshed) }),
          Effect.provide(Layer.fresh(Cycles.layer)),
          Effect.provide(Layer.fresh(Notifications.layer)),
          Effect.provide(Messenger.layer),
          Effect.provideService(
            InstalledSession,
            InstalledSession.of({
              installation: InstallationId.make(randomUUID()),
              actor: { kind: "owner", id: PrincipalId.make(toUUID(fromString(user.id, "user"))), fresh: false },
              name: "Tide",
              revision: 1,
              csrf: "",
              check: () => Effect.fail(new AccessDenied()),
              invoke: () => Effect.sync(() => (sent++, { id: "receipt" }))
            })
          )
        )

        assert.deepStrictEqual([refreshed, sent], [1, alert ? 1 : 0])
      }))
  }
})
