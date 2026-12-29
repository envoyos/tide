# @envoyos/tide-web

## 0.1.0-beta.5

### Patch Changes

- bc3dd69: Run on EnvoyOS 0.1.0-beta.6. Install that version or newer before this one. Browsers keep Tide's icon between visits, so it shows at once on Home.
- 598b45e: Tide's icon in EnvoyOS sits on a dark rounded tile, like Console's.
- @envoyos/tide-domain@0.1.0-beta.5
  - @envoyos/tide-ui@0.1.0-beta.5

## 0.1.0-beta.4

### Minor Changes

- 357e01b: Connect the extension with one press. Settings, Extension finds it in your browser, and the extension asks once before it connects. A code still works for another browser. Connecting and revoking a browser no longer asks you to sign in again. Paused captures, a missing connection or an unreachable server now show in the popup instead of Chrome's error list. The extension asks for the `scripting` permission.
- 357e01b: A cleaner Tide. Every select, date field and disclosure comes from the UI kit, icons are one set in three sizes, and Settings has one short row per setting. Settings, Agent starts with how to run a cycle, and an empty Suggestions list leads there.
- fc700f3: Type preferences, facts, examples and ideas into memory yourself, on an account's page or in Settings, Memory. Agents now read an account's facts and the examples you type, and memory holds about ten times more. Ask tide carries as much of it as its model has room for.
- 52e5657: Home shows only what needs you: suggestions to review, people waiting for a reply, what goes out next and your followers. Growth, People, Ask tide and Activity use the full width, without side borders.

### Patch Changes

- 14d7651: Run on EnvoyOS 0.1.0-beta.5. Install that version or newer before this one.
- Updated dependencies [357e01b]
- Updated dependencies [357e01b]
- Updated dependencies [fc700f3]
- Updated dependencies [52e5657]
  - @envoyos/tide-domain@0.1.0-beta.4
  - @envoyos/tide-ui@0.1.0-beta.4

## 0.1.0-beta.3

### Minor Changes

- 4ecb8a2: Settings → Extension can rebuild from captures, showing a dry run's findings before you confirm, and restore captures after a reset. The drift alert links to the rebuild.

### Patch Changes

- 9534e12: Tide opens in the accent colour you picked, instead of showing blue until your settings load.
- 9388b9a: Screen readers and voice control hear what the screen shows: the accounts switcher, the user menu, the calendar's "To schedule" button and calendar posts now carry their visible words in their names. Shares printed inside Growth's niche bar are dark text, readable in light mode.
- eec0936: An X account address that matches no account says the account doesn't exist, with a button back to X accounts. A failed load offers Try again.
- caa7dbf: Show activity, search, video, interaction and memory history times on the owner's clock, not the browser's, so they agree with the day headings above them.
- b1c7475: Activity's timeline shows as soon as its first sessions load, and reads older sessions only as it scrolls past them, keeping the ones it has.
- 4492c30: Ask and Suggestions say up front when AI can't run: models or the drafting role not set up, AI paused, or the budget spent. Each notice links to Settings, AI. Before, Ask said so only after a message failed.
- a0bc032: When neither Tide's code nor the script that reports it can be downloaded, the page says so and offers a reload instead of showing the opening mark forever.
- ac406b5: Tide's first page downloads about 6 kB less: what only Ask needs loads with the first Ask screen.
- ccb4d12: Say a deleted or unknown Ask conversation doesn't exist, with a link back to Ask, instead of offering to try loading it again.
- 08e10f1: Refuse an Ask turn with the domain's `InvalidRequest` instead of effect's `BadRequest`: on `messages` without words or with too many, on `runId` while another turn runs.
- ec1b86b: The security log lists only what Tide records: devices and X accounts. Core keeps sign-ins, sessions and passkeys.
- ba31624: Signing in again after your session ended while Tide was open brings you back to the page you were on.
- 6ebeec8: Start the bootstrap request from a 1.4 kB entry instead of after 68 kB of contract code. `ContractVersion` and `contractVersionHeader` move to `@envoyos/tide-domain/ContractVersion`.
- 05125c8: Show a retry option when the server limits sign-in requests.
- 0b5ce17: Brand the remaining ids, days and handles in the contract. `CycleRunning.cycleId`, `NotEnoughSignals.id` and `Conflict.existingId` carry their ids; a model `Origin` names one of the server's jobs; health days, spend rows and the context's day are a `Day`; an account's handle is a `Handle`; Ask's angle ids are an `AngleId`; draft reviews have a `ReviewId` and send `expiresAt` as a date-time; the MCP config has its shape.
- a358d9f: The writing brief's fields are named by their visible labels, and clicking a label focuses its field.
- b329e54: Lay posts close in time side by side on the calendar instead of stacking them over each other. A block's text breaks between words and ends in an ellipsis; hovering or focusing it shows the whole post.
- 18ffa17: Offer the List view on the desktop calendar too, so a link to `/calendar?view=agenda` opens with List selected.
- 5984efb: Add a Clock setting (24-hour or 12-hour) under Settings, Regional settings. Times are 24-hour until you pick 12-hour, and every screen follows it, including the cycle times, the weekly review time, quiet hours and the brief time, which now use the time picker instead of the browser's time field.
- 2c54663: Tide's API contract is now version 4: typed list filters, typed preferences and Ask tool parts, branded IDs, and the platform's rate-limit errors. Update the extension and reload open Tide pages after upgrading the server.
- 45b4734: Tide's API contract is now version 5: media uploads send a SHA-256 and get Core's signed part URLs, live events name what changed, and rebuilds and restores can be started from Settings. Update the extension and reload open Tide pages after upgrading the server.
- 5b2c1ea: Tide's API contract is now version 6: People's list counts and Home's suggestion summary come from their own endpoints, and a live `people.changed` event tells People to read again. Update the extension and reload open Tide pages after upgrading the server.
- 649b599: Tide's API contract is now version 7: preferences carry the clock, 24-hour or 12-hour, that every screen, Ask and Telegram write times on. Update the extension and reload open Tide pages after upgrading the server.
- 66d8c4d: Fix broken sentences and labels. The goal card says "Gain 1 follower a day to reach it". The audience heatmap reads "Best: Monday 21:00" on your clock. A post's pace reads "over 3 hours". Settings, Profile names the EnvoyOS account row, and Manage account no longer shows a sign-out icon. Table headers are sentence case, "Eng. rate" is "Engagement rate", and storage sizes share one style. `formatBytes` is gone from `tide/settings/usage-bar`: use `numbers.bytes` from `@envoyos/tide-ui/format`.
- 838ec6e: Send live updates through Core live hints. Open pages now catch changes made in another process within a minute, and the stream closes when the owner loses access. Live events name what changed and no longer carry ids.
- a8fa5cc: Activity's kind chips stay on one row and fade where more scroll in. A post's results page lets its title wrap to two lines, and cut-off post titles in Growth show the whole post on hover and on focus.
- 0a0586e: Removing a draft image while it uploads stops the transfer. An image over X's size limit (5 MB, or 15 MB for a GIF) is refused before it is sent, and the editor says why. An upload whose confirmation fails takes the image back out, so trying again can't attach it twice.
- c765c36: Sharing a draft for review says what went wrong and what to do about it: sharing is off, the draft changed, five copies are already approved, or Tide or EnvoyOS can't answer. Closing the dialog while a link is being made no longer loses it: a notice offers the link once. When the answer is lost, the dialog goes back to the list so you can revoke the link instead of making a second one.
- a8bc103: Coming back to a tab whose session ended shows the sign-in screen. It stayed blank before.
- 13fadd3: Run on EnvoyOS 0.1.0-beta.3 without local patches. Tide’s MCP tools are now operations it provides to MCP clients, so they appear again on beta.3 Core.
- 8681ab1: When a screen's data fails to load, Home, Suggestions, Calendar, Activity, Library and People keep their toolbar, tabs and search. The problem shows where the content goes, names what failed and offers Try again. The writing brief's load error offers Try again too.
- f473b5a: Read a finished experiment's state only once Finished is opened, instead of one request per finished experiment on every visit.
- c57fbbc: The note, skip, schedule and edit dialogs handle a failed submit the same way: they stay open with what you entered, say it didn't go through, and let you try again.
- a4fb411: Inset focus rings in tabs, accordions, items, tables, menus, the new-items pill, videos and search fields use the focus color, so they keep 3:1 contrast in every accent.
- 84a8daa: Write dates, times, relative times, counts, percentages and sizes through the shared formatter, so every screen and the extension write them the same way and times follow your clock. A person's exchanges read as sentences, like "They engaged 4 times. You engaged twice."
- b91225e: Show the health alert at the top of Growth's Overview, and head the posts' figures "Your posts from the last 7 days". A figure's sparkline waits until two days have data, so one day's posts no longer draw as a rise.
- 2420c69: Keep Growth's selected tab in view on a phone, on load and when the tab changes.
- 2737fe5: Home uses the whole window, and the appearance setting in your menu stays on one line.
- df07977: Add `GET /suggestions/summary`: one account's count of suggestions awaiting review, the next to review and the next four scheduled, read in the database. Home's counts, "Review next", "Coming up" and the Suggestions badge read it, so they stay right past 100 open suggestions. "Recently closed" shows a plus when a day closed more than its page holds.
- 57d0a19: Suggestions keeps its selected tab in view on a phone, like Growth.
- e149a53: Open Home with 337 kB of JavaScript instead of 474 kB gzip. Toasts, the Ask sheet, the phone menu, the sidebar menus, the connection note, keyboard shortcuts and their motion load once the browser is idle, or at once when used first. Import `Toaster` from `@envoyos/tide-ui/toaster` and `AccountStack` from `@envoyos/tide-ui/tide/account-stack`.
- 409432f: Run each suggestion move, calendar drag, image removal, conversation delete and angle keep on its own. A quick second action no longer cancels the first or reports its result.
- 5b1372c: Load Inter, Inter Tight and JetBrains Mono from the app instead of relying on fonts installed on the device. Only the Latin variable files load, about 130 kB in all, and Home preloads Inter. Pages import `@envoyos/tide-ui/fonts.css` beside `styles.css`.
- 2a9d301: Library's "Past day" and "Past week" filters now move with the clock in a tab left open.
- 537aca6: Text links use the darker accent, so they keep 4.5:1 contrast on white.
- 194059d: Offer Tide’s three skills, three reference guides and three prompts through MCP. Connect with OAuth and choose what to share in Console.
- b7da1b5: Upload draft images and Ask screenshots straight to Core. An upload now declares the file's SHA-256 and gets one signed PUT URL per part (`parts`, `partSize`) instead of a single Tide `url`. Confirming publishes the upload in Core and keeps it only when it is the announced image type. Image views redirect to Core's signed download link, so Tide no longer stages upload bodies in Postgres or streams image bytes itself. The `transfers` table and the `/transfers/:token` route are gone, and quota comes from Core alone. An upload never confirmed releases its reservation when it is swept.
- 5a62494: A thread takes up to four images on each part, as its draft schema says, instead of four for the whole suggestion. `withMedia` refuses a fifth image on a full post or part, and `mediaCapacity` gives how many a draft holds. A reply, which holds no images, is now refused at upload.
- 919f49a: Write separators as words instead of middle dots: "Review next: …", "Trial 1a2b3c4d, read only", "Tide on Chrome", and Telegram titles like "Tide: Replies".
- d0958a4: Tide has no required settings. It knows the ID of its own extension, so `TIDE_EXTENSION_ORIGIN` is gone, and it no longer stores a hash of the client's address with audit events, so `TIDE_AUDIT_IP_SALT` is gone. Remove both from a manual installation. This needs a fresh database.
- 5a3a703: Give each option one name everywhere: "Match system" for the theme, "Pair the extension" for pairing, "Draft a reply" for replies, and "Last 7 days" style names for every range, in Library, Growth, What works and the charts.
- a68b79c: Frame every screen in one of two centred widths: 720 px for a single stream (Suggestions, Library, Ask) and 1080 px for a screen with an aside or a table (Home, People, a person, a post, Growth, Activity). Growth's title is left-aligned like the others.
- e1a4ab4: Call the command palette "Go to", since it opens views, accounts, settings and actions rather than searching posts or people.
- f52cbfc: Add `GET /lists?account=`: every smart list's count, the whole list counted from one read of the account's signals. People's navigation reads it instead of nine list pages, and shows exact counts instead of "30+". Add the `people.changed` live change, sent when a capture shows a standing change or an account interacting with someone. People reads again on it and on `waiting.changed`, no longer on every parsed capture.
- 1397644: Saving a post's tags now updates Post story and the What works tag table.
- d546dab: The sample workspace gives each account its own posts, mentions and suggestions, and suggests times at the account's audience peaks in the owner's time zone instead of five hours after a suggestion arrives.
- ff5a639: Going back to a screen shows what it read before instead of a skeleton: queries stay five minutes after a screen closes and read again in the background once 30 seconds old.
- 2eeabfe: The reply composer stays open when its account is archived or leaves the sidebar's scope, and replies as the account it shows.
- e178ab8: Show a not-found screen inside the app's frame for unknown addresses and malformed record links, with a link to Home. Show an error screen with Try again and Go to Home when a screen fails, without the error's details.
- 298274c: Settings → AI shows reply-window triage, reply-window drafts and health explanations as the running jobs they are, with a switch the owner can turn off. `JobInfo.phase` is gone.
- ac0925f: Sign the Chromium extension ID with the app release. Install through a matching EnvoyOS Console to set the trusted origin and keep a private audit salt across restarts. Pair the browser in Tide under Settings, then Devices.
- c16c448: Loading skeletons fit the screen: People, Home, Activity and Growth no longer scroll sideways while they load, at phone or desktop width.
- 054e624: When a skip fails, the reasons you picked and your note are there again the next time you open it.
- 18f2c4d: Add a "Skip to content" link as the first stop on every page, so keyboard users reach the page without passing the sidebar.
- 7dafb5f: Show Edit, Keep, Schedule and Skip on each suggestion row, as far as its status allows. The row the J and K keys select is tinted with an accent bar. Keep uses a bookmark icon.
- 5f90d80: Give Suggestions a visible heading, and say at the top of the Kept tab what kept means. A tab with nothing in it no longer leaves a gap for its count.
- 40faf0c: Show each tab's name under its icon in the phone's tab bar.
- a7d1c90: Open in the stored dark theme without a light frame first, including the launch screen. The account's theme is cached on the device for the next load, a theme choice shows at once instead of after the save returns, and it reverts if the save throws. Pages add `themeBoot()` from `@envoyos/tide-ui/lib/theme-boot` to their Vite plugins.
- bc61833: Reuse fingerprinted files on repeat launches, display a local mark during startup and protect edits when a lazy route needs a newer build.
- 0e0b160: Settings keep saving after a save fails, and a settings field shows a change made elsewhere once you leave it. A goal date that is not a real day, such as 31 February, is refused instead of moved to March.
- 5c0e7f6: Open Tide with a single verified workspace request. Restore account selections, show account controls while analytics load and download Ask and command search on demand.
- a8e3dd9: The New device dialog stays open while it makes the token, so the token always shows once and never shows again on the next open.
- 3be62ab: Keep Tide open when you return to the tab while the network is down, and show it once the server answers. Dones still in their Undo time are sent after a new release or session instead of being dropped.
- 518b84e: Keep the trial open when a check of its invitation can't reach the server. It says it is reconnecting and tries again. Only a refused session or invitation ends it, and an expired session now asks the tester to sign in again. It checks once a minute instead of every 10 seconds.
- d190aa9: Invite testers to fictional Tide accounts and share a fixed draft excerpt with optional image previews and comments. Both features default off. This beta requires a fresh Tide database and matching EnvoyOS workspace and document support. Transfer tickets also require an owner browser session.
- a8bc103: When a tester's draft can't be saved because the server is unavailable, Tide says so and keeps the text, instead of asking them to check it.
- 95a8564: "Try again" on Home, Suggestions, Calendar, Growth, Activity and People now reloads what failed, instead of showing the same error.
- c895004: Type the tool calls and results in an Ask thread by each tool's own schemas, so `ask.thread` has no open values. A stored call or result that doesn't fit its tool is dropped with its pair.
- 4844e5d: Send list filters as repeated query keys (`status=kept&status=posted`) instead of comma lists. An unknown or malformed value is now a 400 instead of an empty result. This covers the suggestion, memory, activity timeline and overlay filters.
- b5d15cf: Type each display preference by its key: `me.preferences` returns `Preferences` and `me.setPreference` takes a `Preference` union, so a value of the wrong type is refused. A stored value that no longer fits its key is left out when read.
- eb9f496: A rate limited or oversized request now gets the platform's typed `RateLimited` or `PayloadTooLarge` error, so the web app keeps showing the last data while throttled and the extension reports too many pairing tries reliably.
- 8c8d8a6: Turn storage and budget bars amber from 80% and red when full, and say "near the limit", "limit reached" or "over the limit" beside the share. Below the limit the share no longer rounds up to 100%. Storage shows "Other and reserved" in grey.
- dfe1fdd: Account chips are named by their handle alone, and the X Analytics link in Growth is underlined.
- Updated dependencies [9534e12]
- Updated dependencies [9388b9a]
- Updated dependencies [caa7dbf]
- Updated dependencies [ac406b5]
- Updated dependencies [08e10f1]
- Updated dependencies [ec1b86b]
- Updated dependencies [6ebeec8]
- Updated dependencies [0b5ce17]
- Updated dependencies [b329e54]
- Updated dependencies [e62e7e1]
- Updated dependencies [18ffa17]
- Updated dependencies [6610f26]
- Updated dependencies [c476df9]
- Updated dependencies [06cfaf8]
- Updated dependencies [0d812cd]
- Updated dependencies [5d768da]
- Updated dependencies [417f64a]
- Updated dependencies [6cdece3]
- Updated dependencies [1d88652]
- Updated dependencies [2c54663]
- Updated dependencies [45b4734]
- Updated dependencies [5b2c1ea]
- Updated dependencies [649b599]
- Updated dependencies [66d8c4d]
- Updated dependencies [838ec6e]
- Updated dependencies [6d16371]
- Updated dependencies [f158095]
- Updated dependencies [bb2c054]
- Updated dependencies [b612645]
- Updated dependencies [0a0586e]
- Updated dependencies [c765c36]
- Updated dependencies [746a48a]
- Updated dependencies [4d90f89]
- Updated dependencies [9712881]
- Updated dependencies [c57fbbc]
- Updated dependencies [f557c66]
- Updated dependencies [7cac73d]
- Updated dependencies [279b805]
- Updated dependencies [a4fb411]
- Updated dependencies [96ca54b]
- Updated dependencies [bb5cc1e]
- Updated dependencies [6caba8d]
- Updated dependencies [7968b5d]
- Updated dependencies [84a8daa]
- Updated dependencies [df07977]
- Updated dependencies [e149a53]
- Updated dependencies [eee16a1]
- Updated dependencies [500e63e]
- Updated dependencies [5b1372c]
- Updated dependencies [94921c8]
- Updated dependencies [b704113]
- Updated dependencies [194059d]
- Updated dependencies [4f49413]
- Updated dependencies [b7da1b5]
- Updated dependencies [5a62494]
- Updated dependencies [abe27cc]
- Updated dependencies [cfed67b]
- Updated dependencies [e912ab3]
- Updated dependencies [1c58814]
- Updated dependencies [5a3a703]
- Updated dependencies [dfa0933]
- Updated dependencies [f52cbfc]
- Updated dependencies [3dce388]
- Updated dependencies [7fafd14]
- Updated dependencies [7e08ff4]
- Updated dependencies [b5402dc]
- Updated dependencies [11aaf8f]
- Updated dependencies [25fdb2c]
- Updated dependencies [298274c]
- Updated dependencies [524065a]
- Updated dependencies [b668ea2]
- Updated dependencies [887d295]
- Updated dependencies [ac0925f]
- Updated dependencies [c16c448]
- Updated dependencies [054e624]
- Updated dependencies [330b353]
- Updated dependencies [8fb9170]
- Updated dependencies [38775d4]
- Updated dependencies [60278a0]
- Updated dependencies [7dafb5f]
- Updated dependencies [d0a91bc]
- Updated dependencies [93acb7c]
- Updated dependencies [68c9662]
- Updated dependencies [d972339]
- Updated dependencies [a7d1c90]
- Updated dependencies [44c15c7]
- Updated dependencies [5c0e7f6]
- Updated dependencies [d190aa9]
- Updated dependencies [fce2958]
- Updated dependencies [401a2c5]
- Updated dependencies [c895004]
- Updated dependencies [4844e5d]
- Updated dependencies [b5d15cf]
- Updated dependencies [3de5cef]
- Updated dependencies [8c8d8a6]
- Updated dependencies [74456d5]
- Updated dependencies [4be2d0b]
- Updated dependencies [73fbf23]
  - @envoyos/tide-ui@0.1.0-beta.3
  - @envoyos/tide-domain@0.1.0-beta.3

## 0.1.0-beta.2

### Patch Changes

- @envoyos/tide-domain@0.1.0-beta.2
  - @envoyos/tide-ui@0.1.0-beta.2

## 0.1.0-beta.1

### Patch Changes

- @envoyos/tide-domain@0.1.0-beta.1
  - @envoyos/tide-ui@0.1.0-beta.1
