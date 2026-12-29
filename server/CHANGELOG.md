# @envoyos/tide-server

## 0.1.0-beta.5

### Patch Changes

- 2d7b52d: Open Ask tide on a post on X. It always said "tide couldn't complete this", because the server refused the extension the post it asks about.
- bc3dd69: Run on EnvoyOS 0.1.0-beta.6. Install that version or newer before this one. Browsers keep Tide's icon between visits, so it shows at once on Home.
- 4f5a22f: Connect the extension from Orion on iPhone. Tide only answered the address Chrome gives the extension, so other browsers said "Can't reach tide". It now answers the extension in any browser, and still no other website. The extension you have keeps working.
- 598b45e: Tide's icon in EnvoyOS sits on a dark rounded tile, like Console's.
- @envoyos/tide-domain@0.1.0-beta.5
  - @envoyos/tide-x@0.1.0-beta.5

## 0.1.0-beta.4

### Minor Changes

- fc700f3: Type preferences, facts, examples and ideas into memory yourself, on an account's page or in Settings, Memory. Agents now read an account's facts and the examples you type, and memory holds about ten times more. Ask tide carries as much of it as its model has room for.

### Patch Changes

- 5ecc137: Agents hear why a tool refused: a cycle that is still running, a post that already has a suggestion, or input it can't read. Every refusal used to say only "The tool failed."
- a7c7853: Settings, X accounts lists only archived accounts under Archived. Active accounts showed there too.
- 357e01b: Connect the extension with one press. Settings, Extension finds it in your browser, and the extension asks once before it connects. A code still works for another browser. Connecting and revoking a browser no longer asks you to sign in again. Paused captures, a missing connection or an unreachable server now show in the popup instead of Chrome's error list. The extension asks for the `scripting` permission.
- 14d7651: Run on EnvoyOS 0.1.0-beta.5. Install that version or newer before this one.
- Updated dependencies [357e01b]
- Updated dependencies [fc700f3]
  - @envoyos/tide-domain@0.1.0-beta.4
  - @envoyos/tide-x@0.1.0-beta.4

## 0.1.0-beta.3

### Minor Changes

- b7da1b5: Upload draft images and Ask screenshots straight to Core. An upload now declares the file's SHA-256 and gets one signed PUT URL per part (`parts`, `partSize`) instead of a single Tide `url`. Confirming publishes the upload in Core and keeps it only when it is the announced image type. Image views redirect to Core's signed download link, so Tide no longer stages upload bodies in Postgres or streams image bytes itself. The `transfers` table and the `/transfers/:token` route are gone, and quota comes from Core alone. An upload never confirmed releases its reservation when it is swept.
- d0958a4: Tide has no required settings. It knows the ID of its own extension, so `TIDE_EXTENSION_ORIGIN` is gone, and it no longer stores a hash of the client's address with audit events, so `TIDE_AUDIT_IP_SALT` is gone. Remove both from a manual installation. This needs a fresh database.
- b5402dc: The owner can start a rebuild from captures, or its dry run, and a restore after a database reset through the API. Both run as jobs, one at a time per user, and report progress and results. Rebuilds read each slice by arrival instead of re-reading every selected capture id. Drift alerts name the rebuild.
- 11aaf8f: Remove `GET /people/:handle`. Read a person with `GET /person/:handle`, which also reaches the handle `waiting`.
- 4844e5d: Send list filters as repeated query keys (`status=kept&status=posted`) instead of comma lists. An unknown or malformed value is now a 400 instead of an empty result. This covers the suggestion, memory, activity timeline and overlay filters.

### Patch Changes

- e4e11e5: Read every account's overview in two queries instead of seven per account, and skip the capture nudge's overviews once today's nudge went.
- 9686cce: Read the activity timeline and the video log a page at a time from each kind's time index, instead of scanning every view, action, click, search and video of the account. Read the reading list from the newest views, instead of totalling every view of the account on each page.
- 15a4b90: Join browsing pieces into sessions and page them in the database, reading only the pieces that end in the window, instead of loading 30 days of pieces on every page.
- 08e10f1: Refuse an Ask turn with the domain's `InvalidRequest` instead of effect's `BadRequest`: on `messages` without words or with too many, on `runId` while another turn runs.
- a9758a1: An Ask run whose thread id names no conversation now answers `NotFound` instead of an internal error.
- 7d25e28: Adding or restoring an account now queues one parse job per earlier capture of it, committed with the account, instead of parsing them in a background fiber that a restart could lose.
- d9247cd: Parsing a capture writes how people stand towards the accounts in a few statements per table, not several per person.
- 0b5ce17: Brand the remaining ids, days and handles in the contract. `CycleRunning.cycleId`, `NotEnoughSignals.id` and `Conflict.existingId` carry their ids; a model `Origin` names one of the server's jobs; health days, spend rows and the context's day are a `Day`; an account's handle is a `Handle`; Ask's angle ids are an `AngleId`; draft reviews have a `ReviewId` and send `expiresAt` as a date-time; the MCP config has its shape.
- 9a4ad3a: Open capture health without scanning every capture ever uploaded: each account's last capture is kept as captures parse. It now outlives the capture retention sweep.
- 62e8514: Retry a capture's parse after a deadlock, and keep the capture stored for its job's retry when the database can't be reached, instead of marking it failed.
- cafea37: Ask again for a capture's parse when its run was lost. A capture still stored an hour after its parse was asked for gets a new run, and restored captures get their first.
- 4efe63d: Parse a capture in fewer statements: posts, analytics and people histories are read from the point before the new readings and written in batches. Posts and people are locked in key order, so two parses of the same user no longer deadlock.
- 811cafa: Captures that arrive together with the same new post or person merge what each saw, instead of the last one replacing the others.
- 6cdece3: Write Telegram reminders, pauses, missed-cycle alerts and the brief's plan on the owner's clock, 24-hour unless they pick 12-hour. Ask is told the owner's zone and clock, so its answers write times the same way.
- 2c54663: Tide's API contract is now version 4: typed list filters, typed preferences and Ask tool parts, branded IDs, and the platform's rate-limit errors. Update the extension and reload open Tide pages after upgrading the server.
- 45b4734: Tide's API contract is now version 5: media uploads send a SHA-256 and get Core's signed part URLs, live events name what changed, and rebuilds and restores can be started from Settings. Update the extension and reload open Tide pages after upgrading the server.
- 5b2c1ea: Tide's API contract is now version 6: People's list counts and Home's suggestion summary come from their own endpoints, and a live `people.changed` event tells People to read again. Update the extension and reload open Tide pages after upgrading the server.
- 649b599: Tide's API contract is now version 7: preferences carry the clock, 24-hour or 12-hour, that every screen, Ask and Telegram write times on. Update the extension and reload open Tide pages after upgrading the server.
- 838ec6e: Send live updates through Core live hints. Open pages now catch changes made in another process within a minute, and the stream closes when the owner loses access. Live events name what changed and no longer carry ids.
- e1acf26: A request signed in with a device token or session while the database is unreachable now gets a retryable `Unavailable` error instead of a 500, and a streaming response keeps running when its device can't be rechecked.
- 8890c9a: When the database is briefly unreachable, a request now gets a retryable `Unavailable` error instead of an internal error, so the web app keeps the last data and tries again.
- cd6b079: Add a daily `derived.retention` sweep at 03:35 UTC for what tide parses out of captures and reads only recently: trends and unknown operations are kept 30 days; browsing sessions, views, clicks, searches and video watches 90 days. The activity log and Library's "read" and "opened" filters now reach back 90 days. Post analytics, interactions, actions, X notifications and the audit log are kept as before.
- a09a54f: A device token renews itself each time it is used, so a paired extension in use keeps working past 30 days. Settings stops listing a device 30 days after it was revoked or expired, and old pairing codes are cleared.
- c765c36: Sharing a draft for review says what went wrong and what to do about it: sharing is off, the draft changed, five copies are already approved, or Tide or EnvoyOS can't answer. Closing the dialog while a link is being made no longer loses it: a notice offers the link once. When the answer is lost, the dialog goes back to the list so you can revoke the link instead of making a second one.
- 13fadd3: Run on EnvoyOS 0.1.0-beta.3 without local patches. Tide’s MCP tools are now operations it provides to MCP clients, so they appear again on beta.3 Core.
- fa2d7fb: Finishing an experiment closes it and writes its lesson together, so two finishes at once write one lesson and an abandoned experiment keeps none. An archived account can no longer start an experiment.
- c87331f: A trial request, a draft review or an app launch that fails on the server is logged with its cause.
- df07977: Add `GET /suggestions/summary`: one account's count of suggestions awaiting review, the next to review and the next four scheduled, read in the database. Home's counts, "Review next", "Coming up" and the Suggestions badge read it, so they stay right past 100 open suggestions. "Recently closed" shows a plus when a day closed more than its page holds.
- 2b15cc6: Read mentions, capture health, a health day, what works, patterns and growth without scanning or sorting a year of rows, and index the unattributed captures, bookmarks, a post's engagers, reply-window pings and repurposing suggestions.
- 55d34e6: A write sent with an idempotency key while the database is unreachable now gets a retryable `Unavailable` error, and a write that ran still returns its reply when its key can't be stored.
- 18b3264: Free an Idempotency-Key after 10 minutes when its first request died without a reply, so a retry runs again instead of getting 409 for a day.
- fdde7f4: Drop the `storage.transfers`, `windows.resume` and `capture.resume` crons, which ran every one or two minutes on an idle install. Expired transfers are already deleted when a ticket is made, and a reply window's claim commits with its job. A capture whose parse is asked for now arms a one-off `capture.resume` timer for that hour, so lost parses are asked for again only while such captures exist. Restored captures ask for their parse at once.
- c2a3a99: Unzip and zip capture batches on Node's zlib streams, and write each kept record on its own, so a large upload no longer stalls other requests: a 17 MB batch's longest event-loop stall drops from about 240 ms to about 35 ms.
- eee16a1: Answer an EnvoyOS issuer outage with a decodable `Unavailable { dependency: "platform" }` body instead of an empty 503.
- 1c32a39: Index captures by account, so an account's last capture is found without walking back through every capture of the user.
- b704113: Read the user's clock in one place. A time zone the runtime doesn't know now reads as UTC everywhere, instead of failing a job, skipping the morning brief or sending at UTC depending on the rule. `Day` is branded and lives in `time/LocalClock`.
- 0354a67: Judge an unsure match once per post: one `matchJudge` call weighs the post against up to 10 candidate suggestions, instead of one call per suggestion.
- 194059d: Offer Tide’s three skills, three reference guides and three prompts through MCP. Connect with OAuth and choose what to share in Console.
- 4f49413: Memory an MCP client writes marks its evidence as from untrusted text, since the client may have read posts from X first.
- 5a62494: A thread takes up to four images on each part, as its draft schema says, instead of four for the whole suggestion. `withMedia` refuses a fifth image on a full post or part, and `mediaCapacity` gives how many a draft holds. A reply, which holds no images, is now refused at upload.
- abe27cc: Answer `Unavailable` (503) instead of failing with a defect when storage is down while a draft image or an Ask screenshot is uploaded, confirmed, stored or removed, or when an image link is made. Retrying once storage is back succeeds.
- 17707cb: Read mentions from the reply, mention and quote indexes a page at a time, and check whether each was answered by index, instead of scanning every post the user's captures hold.
- 919f49a: Write separators as words instead of middle dots: "Review next: …", "Trial 1a2b3c4d, read only", "Tide on Chrome", and Telegram titles like "Tide: Replies".
- 3e36cdb: Run every schedule for the installed owner only, under the owner's own lease. Guests and testers get no background work, and a failing schedule now fails its run instead of being logged and skipped.
- 28c1c90: Keep a parsed capture parsed when a step after its commit fails. The failure is logged instead.
- f52cbfc: Add `GET /lists?account=`: every smart list's count, the whole list counted from one read of the account's signals. People's navigation reads it instead of nine list pages, and shows exact counts instead of "30+". Add the `people.changed` live change, sent when a capture shows a standing change or an account interacting with someone. People reads again on it and on `waiting.changed`, no longer on every parsed capture.
- d01fa2e: Search people in a stored, lower-cased copy of their handle, name and bio, newest first by index, instead of parsing and case-folding every profile on each search.
- 7f5826a: Keep a person's blue check, verification type, affiliation and protected state when a slim copy or an X REST list shows them. REST lists now read the blue check too.
- 2d71465: Read a person's history, standing, changes, lists and stats at once instead of one after another.
- 1e0a91a: Read a person's history from the account's actions on them and on their posts by index, instead of scanning every post and action the user's captures hold.
- ce8c480: Read only each post's latest analytics in What works, patterns and growth, instead of the account's whole analytics history.
- 887d295: Ask and the Telegram bot say when storage or Core is down, instead of asking for a different photo or blaming a screenshot. An outage of Core or storage answers the retryable `Unavailable` like a database outage does. A request whose body breaks off answers 400, not "too large". Logs say whether an outage or a bug stopped a job, and keep the cause of every failure Tide works around.
- 5122f40: Move capture processing, rebuilds, reminders and maintenance to EnvoyOS jobs and timers. This beta requires a fresh Tide database and a matching Core release.
- ac0925f: Sign the Chromium extension ID with the app release. Install through a matching EnvoyOS Console to set the trusted origin and keep a private audit salt across restarts. Pair the browser in Tide under Settings, then Devices.
- 8439e21: Smart lists read counts only for the people around the account, and a list's later pages reuse the members its first page found, for up to 5 minutes.
- 77e12e0: Smart lists read follower counts from a column Postgres keeps beside each profile, joined to the account's relationships, and read followers 30 days ago only for "Rising". A list's first page takes about a third less time.
- 60278a0: Answer a storage outage on photo and capture uploads with a retryable `Unavailable` instead of a 500.
- f990861: Actions, views and feed sightings keep their post's author, filled in when the post arrives later. Smart lists, the morning brief and the For You mix group by it instead of looking up each post: "Read, not engaged" reads in about a tenth of the time, the mix in about a fifth.
- d972339: A Telegram button whose move fails for a passing reason stays pressable and asks you to try again, instead of saying it is no longer open.
- 860ae54: Look a Telegram link up in Core once per request or worker lease for up to 30 seconds, and read the chat's conversation without a row lock, so notifications, bot turns and button presses for one owner no longer queue behind each other.
- bc61833: Reuse fingerprinted files on repeat launches, display a local mark during startup and protect edits when a lazy route needs a newer build.
- 5c0e7f6: Open Tide with a single verified workspace request. Restore account selections, show account controls while analytics load and download Ask and command search on demand.
- eb9cab0: Require two runtime connections and recommend four. Tide now checks its migration journal and Core before reporting ready. Optional provider and worker failures remain visible separately in Console.
- d190aa9: Invite testers to fictional Tide accounts and share a fixed draft excerpt with optional image previews and comments. Both features default off. This beta requires a fresh Tide database and matching EnvoyOS workspace and document support. Transfer tickets also require an owner browser session.
- c895004: Type the tool calls and results in an Ask thread by each tool's own schemas, so `ask.thread` has no open values. A stored call or result that doesn't fit its tool is dropped with its pair.
- b5d15cf: Type each display preference by its key: `me.preferences` returns `Preferences` and `me.setPreference` takes a `Preference` union, so a value of the wrong type is refused. A stored value that no longer fits its key is left out when read.
- eb9f496: A rate limited or oversized request now gets the platform's typed `RateLimited` or `PayloadTooLarge` error, so the web app keeps showing the last data while throttled and the extension reports too many pairing tries reliably.
- 3de5cef: A request that doesn't declare its length is held to its route's size limit, not the server's 8 MiB, and answered 413 `PayloadTooLarge` past it, not 500. The trial's API declares `RateLimited` and `PayloadTooLarge` as the main one does.
- 7d7c04b: Count waiting people and open reply windows in the database for the morning brief and Telegram's /home and /waiting, and list only the people they show, instead of loading every waiting person and window with their posts.
- 814c497: Read best times and repurposing without each post's tags, read when posts were last repurposed once, and match patterns to the account's pillars in the same read as its posts.
- Updated dependencies [ac406b5]
- Updated dependencies [08e10f1]
- Updated dependencies [ec1b86b]
- Updated dependencies [6ebeec8]
- Updated dependencies [0b5ce17]
- Updated dependencies [6cdece3]
- Updated dependencies [2c54663]
- Updated dependencies [45b4734]
- Updated dependencies [5b2c1ea]
- Updated dependencies [649b599]
- Updated dependencies [838ec6e]
- Updated dependencies [c765c36]
- Updated dependencies [746a48a]
- Updated dependencies [4d90f89]
- Updated dependencies [9712881]
- Updated dependencies [df07977]
- Updated dependencies [eee16a1]
- Updated dependencies [b704113]
- Updated dependencies [194059d]
- Updated dependencies [4f49413]
- Updated dependencies [b7da1b5]
- Updated dependencies [5a62494]
- Updated dependencies [abe27cc]
- Updated dependencies [f52cbfc]
- Updated dependencies [7f5826a]
- Updated dependencies [3dce388]
- Updated dependencies [b5402dc]
- Updated dependencies [11aaf8f]
- Updated dependencies [298274c]
- Updated dependencies [887d295]
- Updated dependencies [ac0925f]
- Updated dependencies [60278a0]
- Updated dependencies [d972339]
- Updated dependencies [5c0e7f6]
- Updated dependencies [d190aa9]
- Updated dependencies [c895004]
- Updated dependencies [4844e5d]
- Updated dependencies [b5d15cf]
- Updated dependencies [3de5cef]
- Updated dependencies [73fbf23]
- Updated dependencies [074da0b]
  - @envoyos/tide-domain@0.1.0-beta.3
  - @envoyos/tide-x@0.1.0-beta.3

## 0.1.0-beta.2

### Patch Changes

- be495e6: Protect private browsing and owner decisions, improve capture and job reliability, and fix calendar, settings and accessibility issues. Update Tide and its extension together. Replace the old extension origin and pair again as described in the upgrade guide.
- @envoyos/tide-domain@0.1.0-beta.2
  - @envoyos/tide-x@0.1.0-beta.2

## 0.1.0-beta.1

### Patch Changes

- Sign in to Tide through `home.example.org` when EnvoyOS uses a dedicated Home subdomain. Installations that use the root domain keep their existing sign-in flow.
- @envoyos/tide-domain@0.1.0-beta.1
  - @envoyos/tide-x@0.1.0-beta.1
