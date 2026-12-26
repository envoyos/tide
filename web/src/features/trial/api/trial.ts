/**
 * The tester's requests. This client knows only `TrialApi`: no owner route, and nothing it reads is kept.
 * @stability unstable
 * @since 0.1.0
 */
import { bootstrap } from "@envoyos/sdk/Bootstrap"
import { credentials } from "@envoyos/sdk/Credentials"
import { BrowserSession } from "@envoyos/sdk/Installation"
import { TrialApi } from "@envoyos/tide-domain/trial/TrialApi"
import type { TrialSession, Write } from "@envoyos/tide-domain/trial/Workspace"
import * as Effect from "effect/Effect"
import { flow } from "effect/Function"
import * as HttpApiClient from "effect/http-api/HttpApiClient"
import * as FetchHttpClient from "effect/http/FetchHttpClient"
import * as HttpClient from "effect/http/HttpClient"
import * as HttpClientRequest from "effect/http/HttpClientRequest"

import { apiOrigin } from "../../../lib/api/origins.ts"

/**
 * A tester's workspace with the session it belongs to.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Session = typeof TrialSession.Type

const clientFor = (csrf?: string) =>
  HttpApiClient.make(TrialApi, {
    baseUrl: apiOrigin,
    transformClient: flow(
      credentials,
      HttpClient.mapRequest(csrf === undefined ? (request) => request : HttpClientRequest.setHeader("x-csrf", csrf))
    )
  }).pipe(Effect.provide(FetchHttpClient.layer))

/**
 * Opens the tester's workspace. Fails `TrialSignedOut` when nobody is signed in and `TrialEnded` for an account
 * without an active invitation.
 * @stability unstable
 * @category queries
 * @since 0.1.0
 */
export const openTrial = clientFor().pipe(
  Effect.flatMap((client) => client.trial.open()),
  Effect.timeout("10 seconds")
)

/**
 * Saves or removes one draft. The write names the revision it is based on, so sending it twice changes nothing twice.
 * @stability unstable
 * @category mutations
 * @since 0.1.0
 */
export const saveDraft = (csrf: string, write: typeof Write.Type) =>
  clientFor(csrf).pipe(
    Effect.flatMap((client) => client.trial.save({ payload: write })),
    Effect.timeout("10 seconds")
  )

/**
 * Reads the tester's session from the EnvoyOS runtime, not the workspace: it says whether the invitation still holds.
 * @stability unstable
 * @category queries
 * @since 0.1.0
 */
export const readSession = bootstrap(BrowserSession, apiOrigin + "/auth/session").pipe(
  Effect.provide(FetchHttpClient.layer)
)
