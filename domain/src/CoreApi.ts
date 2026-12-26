/**
 * Every group of Tide's contract but Ask, for a client that opens without it. Ask's messages carry the schemas of every
 * tool the agent can run, so a page that never asks shouldn't download them.
 *
 * @since 0.1.0
 */
import * as HttpApi from "effect/http-api/HttpApi"
import { AccountsApi } from "./api/AccountsApi.ts"
import { ActivityApi } from "./api/ActivityApi.ts"
import { SessionApi } from "./api/AuthApi.ts"
import { BriefApi } from "./api/BriefApi.ts"
import { CapturesApi } from "./api/CapturesApi.ts"
import { CyclesApi } from "./api/CyclesApi.ts"
import { DevicesApi, PairingApi } from "./api/DevicesApi.ts"
import { EventsApi } from "./api/EventsApi.ts"
import { ExperimentsApi } from "./api/ExperimentsApi.ts"
import { FeedsApi } from "./api/FeedsApi.ts"
import { IngestApi } from "./api/IngestApi.ts"
import { LibraryApi } from "./api/LibraryApi.ts"
import { McpApi } from "./api/McpApi.ts"
import { MeApi } from "./api/MeApi.ts"
import { MediaApi } from "./api/MediaApi.ts"
import { MemoryApi } from "./api/MemoryApi.ts"
import { MentionsApi } from "./api/MentionsApi.ts"
import { ModelsApi } from "./api/ModelsApi.ts"
import { OverlayApi } from "./api/OverlayApi.ts"
import { PeopleApi } from "./api/PeopleApi.ts"
import { PlanApi } from "./api/PlanApi.ts"
import { ResultsApi } from "./api/ResultsApi.ts"
import { ReviewsApi } from "./api/ReviewsApi.ts"
import { SecurityApi } from "./api/SecurityApi.ts"
import { SettingsApi } from "./api/SettingsApi.ts"
import { SuggestionsApi } from "./api/SuggestionsApi.ts"
import { SystemApi } from "./api/SystemApi.ts"
import { TelegramApi } from "./api/TelegramApi.ts"
import { WindowsApi } from "./api/WindowsApi.ts"
import { ContractCheck, DefectReporting, MalformedIds, RequestLimits } from "./Contract.ts"

/**
 * Tide's API without Ask; `TideApi` is this and `AskOnlyApi`. The middleware applies to every group added before it.
 *
 * @stability unstable
 * @category api
 * @since 0.1.0
 */
export class CoreApi extends HttpApi.make("tide")
  .add(SystemApi)
  .add(SessionApi)
  .add(DevicesApi)
  .add(PairingApi)
  .add(SecurityApi)
  .add(MeApi)
  .add(AccountsApi)
  .add(SettingsApi)
  .add(IngestApi)
  .add(CapturesApi)
  .add(MediaApi)
  .add(ActivityApi)
  .add(LibraryApi)
  .add(PeopleApi)
  .add(MentionsApi)
  .add(ResultsApi)
  .add(FeedsApi)
  .add(SuggestionsApi)
  .add(MemoryApi)
  .add(BriefApi)
  .add(PlanApi)
  .add(McpApi)
  .add(CyclesApi)
  .add(TelegramApi)
  .add(EventsApi)
  .add(ModelsApi)
  .add(WindowsApi)
  .add(ExperimentsApi)
  .add(OverlayApi)
  .add(ReviewsApi)
  .middleware(RequestLimits)
  .middleware(DefectReporting)
  .middleware(MalformedIds)
  .middleware(ContractCheck)
  .prefix("/tide")
{}
