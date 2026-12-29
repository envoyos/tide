# @envoyos/tide-domain

## 0.1.0-beta.5

No changes in this release.

## 0.1.0-beta.4

### Minor Changes

- fc700f3: Type preferences, facts, examples and ideas into memory yourself, on an account's page or in Settings, Memory. Agents now read an account's facts and the examples you type, and memory holds about ten times more. Ask tide carries as much of it as its model has room for.

### Patch Changes

- 357e01b: Connect the extension with one press. Settings, Extension finds it in your browser, and the extension asks once before it connects. A code still works for another browser. Connecting and revoking a browser no longer asks you to sign in again. Paused captures, a missing connection or an unreachable server now show in the popup instead of Chrome's error list. The extension asks for the `scripting` permission.

## 0.1.0-beta.3

### Minor Changes

- 08e10f1: Refuse an Ask turn with the domain's `InvalidRequest` instead of effect's `BadRequest`: on `messages` without words or with too many, on `runId` while another turn runs.
- 6ebeec8: Start the bootstrap request from a 1.4 kB entry instead of after 68 kB of contract code. `ContractVersion` and `contractVersionHeader` move to `@envoyos/tide-domain/ContractVersion`.
- 0b5ce17: Brand the remaining ids, days and handles in the contract. `CycleRunning.cycleId`, `NotEnoughSignals.id` and `Conflict.existingId` carry their ids; a model `Origin` names one of the server's jobs; health days, spend rows and the context's day are a `Day`; an account's handle is a `Handle`; Ask's angle ids are an `AngleId`; draft reviews have a `ReviewId` and send `expiresAt` as a date-time; the MCP config has its shape.
- 4d90f89: Require every field that older servers or stored rows could leave out. Decoding no longer fills Settings, Suggestion, CaptureHealth, IngestReceipt, Conversation `intent`, BriefFacts `weekly` and `text`, PersonDetail `stats`, PostStory `tags`, PlannedPost `partOf`, Cadence `long` or XUser `affiliate`. Reset data stored before these fields existed.
- df07977: Add `GET /suggestions/summary`: one account's count of suggestions awaiting review, the next to review and the next four scheduled, read in the database. Home's counts, "Review next", "Coming up" and the Suggestions badge read it, so they stay right past 100 open suggestions. "Recently closed" shows a plus when a day closed more than its page holds.
- b7da1b5: Upload draft images and Ask screenshots straight to Core. An upload now declares the file's SHA-256 and gets one signed PUT URL per part (`parts`, `partSize`) instead of a single Tide `url`. Confirming publishes the upload in Core and keeps it only when it is the announced image type. Image views redirect to Core's signed download link, so Tide no longer stages upload bodies in Postgres or streams image bytes itself. The `transfers` table and the `/transfers/:token` route are gone, and quota comes from Core alone. An upload never confirmed releases its reservation when it is swept.
- f52cbfc: Add `GET /lists?account=`: every smart list's count, the whole list counted from one read of the account's signals. People's navigation reads it instead of nine list pages, and shows exact counts instead of "30+". Add the `people.changed` live change, sent when a capture shows a standing change or an account interacting with someone. People reads again on it and on `waiting.changed`, no longer on every parsed capture.
- b5402dc: The owner can start a rebuild from captures, or its dry run, and a restore after a database reset through the API. Both run as jobs, one at a time per user, and report progress and results. Rebuilds read each slice by arrival instead of re-reading every selected capture id. Drift alerts name the rebuild.
- 11aaf8f: Remove `GET /people/:handle`. Read a person with `GET /person/:handle`, which also reaches the handle `waiting`.
- c895004: Type the tool calls and results in an Ask thread by each tool's own schemas, so `ask.thread` has no open values. A stored call or result that doesn't fit its tool is dropped with its pair.
- 4844e5d: Send list filters as repeated query keys (`status=kept&status=posted`) instead of comma lists. An unknown or malformed value is now a 400 instead of an empty result. This covers the suggestion, memory, activity timeline and overlay filters.
- b5d15cf: Type each display preference by its key: `me.preferences` returns `Preferences` and `me.setPreference` takes a `Preference` union, so a value of the wrong type is refused. A stored value that no longer fits its key is left out when read.

### Patch Changes

- ac406b5: Tide's first page downloads about 6 kB less: what only Ask needs loads with the first Ask screen.
- ec1b86b: The security log lists only what Tide records: devices and X accounts. Core keeps sign-ins, sessions and passkeys.
- 6cdece3: Write Telegram reminders, pauses, missed-cycle alerts and the brief's plan on the owner's clock, 24-hour unless they pick 12-hour. Ask is told the owner's zone and clock, so its answers write times the same way.
- 2c54663: Tide's API contract is now version 4: typed list filters, typed preferences and Ask tool parts, branded IDs, and the platform's rate-limit errors. Update the extension and reload open Tide pages after upgrading the server.
- 45b4734: Tide's API contract is now version 5: media uploads send a SHA-256 and get Core's signed part URLs, live events name what changed, and rebuilds and restores can be started from Settings. Update the extension and reload open Tide pages after upgrading the server.
- 5b2c1ea: Tide's API contract is now version 6: People's list counts and Home's suggestion summary come from their own endpoints, and a live `people.changed` event tells People to read again. Update the extension and reload open Tide pages after upgrading the server.
- 649b599: Tide's API contract is now version 7: preferences carry the clock, 24-hour or 12-hour, that every screen, Ask and Telegram write times on. Update the extension and reload open Tide pages after upgrading the server.
- 838ec6e: Send live updates through Core live hints. Open pages now catch changes made in another process within a minute, and the stream closes when the owner loses access. Live events name what changed and no longer carry ids.
- c765c36: Sharing a draft for review says what went wrong and what to do about it: sharing is off, the draft changed, five copies are already approved, or Tide or EnvoyOS can't answer. Closing the dialog while a link is being made no longer loses it: a notice offers the link once. When the answer is lost, the dialog goes back to the list so you can revoke the link instead of making a second one.
- 746a48a: Drift alerts name the parser's real paths, `x/src` and `x/src/ParserVersion.ts`, and no longer tell the owner to run a `reparse` tool that doesn't exist.
- 9712881: Experiments no longer refuse every arm after skipped or expired suggestions leave the arms two or more apart.
- eee16a1: Answer an EnvoyOS issuer outage with a decodable `Unavailable { dependency: "platform" }` body instead of an empty 503.
- b704113: Read the user's clock in one place. A time zone the runtime doesn't know now reads as UTC everywhere, instead of failing a job, skipping the morning brief or sending at UTC depending on the rule. `Day` is branded and lives in `time/LocalClock`.
- 194059d: Offer Tide’s three skills, three reference guides and three prompts through MCP. Connect with OAuth and choose what to share in Console.
- 4f49413: Memory an MCP client writes marks its evidence as from untrusted text, since the client may have read posts from X first.
- 5a62494: A thread takes up to four images on each part, as its draft schema says, instead of four for the whole suggestion. `withMedia` refuses a fifth image on a full post or part, and `mediaCapacity` gives how many a draft holds. A reply, which holds no images, is now refused at upload.
- abe27cc: Answer `Unavailable` (503) instead of failing with a defect when storage is down while a draft image or an Ask screenshot is uploaded, confirmed, stored or removed, or when an image link is made. Retrying once storage is back succeeds.
- 3dce388: Count a bare domain such as `tide.dev` as a 23-character link, as X does, and colour the draft preview by the same rules: an email address is no link, a hashtag takes accented letters, and a link keeps a closing bracket it opened.
- 298274c: Settings → AI shows reply-window triage, reply-window drafts and health explanations as the running jobs they are, with a switch the owner can turn off. `JobInfo.phase` is gone.
- 887d295: Ask and the Telegram bot say when storage or Core is down, instead of asking for a different photo or blaming a screenshot. An outage of Core or storage answers the retryable `Unavailable` like a database outage does. A request whose body breaks off answers 400, not "too large". Logs say whether an outage or a bug stopped a job, and keep the cause of every failure Tide works around.
- ac0925f: Sign the Chromium extension ID with the app release. Install through a matching EnvoyOS Console to set the trusted origin and keep a private audit salt across restarts. Pair the browser in Tide under Settings, then Devices.
- 60278a0: Answer a storage outage on photo and capture uploads with a retryable `Unavailable` instead of a 500.
- d972339: A Telegram button whose move fails for a passing reason stays pressable and asks you to try again, instead of saying it is no longer open.
- 5c0e7f6: Open Tide with a single verified workspace request. Restore account selections, show account controls while analytics load and download Ask and command search on demand.
- d190aa9: Invite testers to fictional Tide accounts and share a fixed draft excerpt with optional image previews and comments. Both features default off. This beta requires a fresh Tide database and matching EnvoyOS workspace and document support. Transfer tickets also require an owner browser session.
- 3de5cef: A request that doesn't declare its length is held to its route's size limit, not the server's 8 MiB, and answered 413 `PayloadTooLarge` past it, not 500. The trial's API declares `RateLimited` and `PayloadTooLarge` as the main one does.
- 73fbf23: `WeekPost.suggestionId` is a `SuggestionId`, so `weekOf` keeps the brand through to `WeekPlan`.

## 0.1.0-beta.2

No changes in this release.

## 0.1.0-beta.1

No changes in this release.
