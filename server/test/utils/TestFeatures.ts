// Exercise real services over migrated PostgreSQL with a local installation identity.
// External storage, chat, models and X image downloads stay in process.
import * as Chat from "effect/chat/Chat"
import * as ChatTest from "effect/chat/ChatTest"
import * as Layer from "effect/Layer"
import { randomUUID } from "node:crypto"
import { AppConfig } from "../../src/config/AppConfig.ts"
import { Messenger } from "../../src/modules/telegram/Messenger.ts"
import type { Models } from "../../src/platform/models/Models.ts"
import { FeaturesLive } from "../../src/roles/Features.ts"
import { Intents } from "../../src/roles/Intents.ts"

import { BudgetFixture } from "../fixtures/Budgets.ts"
import { BotDirectory } from "../fixtures/TelegramLinks.ts"
import { RecordedModel } from "./RecordedModel.ts"
import { TestHttp } from "./TestHttp.ts"
import { TestDatabase, TestObjectStorage } from "./TestStores.ts"

/** The features on `models`: `Models.layerOff` for a server without a key. */
export const testFeatures = <R, E>(models: Layer.Layer<Models | R, E>) =>
  FeaturesLive.pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        TestDatabase,
        TestObjectStorage,
        AppConfig.layer("https://tide.os.localhost", "https://mcp.os.localhost/mcp"),
        Intents.layer(randomUUID()).pipe(Layer.provide(TestDatabase)),
        TestHttp,
        Layer.effect(Messenger, Chat.Chat).pipe(Layer.provideMerge(ChatTest.layer({ platform: "telegram" }))),
        BotDirectory.layer.pipe(Layer.provide(TestDatabase)),
        BudgetFixture.layer.pipe(Layer.provideMerge(models))
      )
    )
  )

/** The features on recorded models. */
export const TestFeatures = testFeatures(RecordedModel.layer)
