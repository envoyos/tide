import { assert, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { uploaderState } from "../../../src/background/UploaderState.ts"
import { PAIRED, SERVER, tokenOf } from "../../utils/Background.ts"

it.effect("a pairing while an upload notes how it went: the new token stays", () =>
  Effect.gen(function*() {
    const store = yield* uploaderState(`tide-uploader-test-${crypto.randomUUID()}`)
    yield* store.update(() => PAIRED)
    const connection = { serverUrl: SERVER, token: tokenOf("tide_extension_new") }

    yield* Effect.all([
      store.update((state) => ({ ...state, failures: state.failures + 1 })),
      store.update((state) => ({ ...state, connections: { ...state.connections, b: connection }, current: "b" })),
      store.update((state) => ({ ...state, failures: state.failures + 1 }))
    ], { concurrency: "unbounded" })
    const { connections, current, failures } = yield* store.read

    assert.deepStrictEqual([current, failures], ["b", 2])
    assert.deepStrictEqual(connections["b"], connection)
  }))
