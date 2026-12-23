/**
 * Installed owner balances for service tests without a second database.
 * @stability unstable
 * @since 0.0.1
 */
import type { UserId } from "@envoyos/tide-domain/Ids"
import { Day } from "@envoyos/tide-domain/time/LocalClock"
import { Clock, Context, Effect, Layer } from "effect"

import { Models } from "../../src/platform/models/Models.ts"

export class BudgetFixture extends Context.Service<BudgetFixture, {
  readonly charge: (owner: UserId, cap: number) => Effect.Effect<void>
}>()("tide/test/BudgetFixture") {
  static readonly layer = Layer.effectContext(Effect.gen(function*() {
    const models = yield* Models
    const balances = new Map<UserId, { cap: number; chargedAt: number }>()

    const charge = Effect.fnUntraced(function*(owner: UserId, cap: number) {
      balances.set(owner, { cap, chargedAt: yield* Clock.currentTimeMillis })
    })

    return Context.make(BudgetFixture, { charge }).pipe(Context.add(Models, {
      ...models,
      current: Effect.fnUntraced(function*(owner: UserId) {
        const active = models.current ? yield* models.current(owner) : models
        const balance = balances.get(owner)
        if (!balance) return active

        const now = new Date(yield* Clock.currentTimeMillis).toISOString()
        const charged = new Date(balance.chargedAt).toISOString()

        return {
          ...active,
          windows: {
            day: {
              capMicros: balance.cap,
              spentMicros: now.slice(0, 10) === charged.slice(0, 10) ? 3000000 : 0,
              paused: false
            },
            month: {
              capMicros: 150000000,
              spentMicros: now.slice(0, 7) === charged.slice(0, 7) ? 3000000 : 0,
              paused: false
            }
          }
        }
      }),
      history: Effect.fnUntraced(function*(owner: UserId, days: number) {
        const balance = balances.get(owner)
        if (!balance || (yield* Clock.currentTimeMillis) - balance.chargedAt >= days * 86400000) return []

        return [{
          day: Day.make(new Date(balance.chargedAt).toISOString().slice(0, 10)),
          role: "drafting",
          model: "writer",
          calls: 1,
          costMicros: 3000000
        }]
      })
    }))
  }))
}

export const useBudget = Effect.fnUntraced(function*(owner: UserId, cap = 1000000) {
  yield* (yield* BudgetFixture).charge(owner, cap)
})
