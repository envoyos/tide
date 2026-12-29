# @envoyos/tide-extension

## 0.1.0-beta.5

### Patch Changes

- 4f5a22f: Connect the extension from Orion on iPhone. Tide only answered the address Chrome gives the extension, so other browsers said "Can't reach tide". It now answers the extension in any browser, and still no other website. The extension you have keeps working.
- @envoyos/tide-domain@0.1.0-beta.5
  - @envoyos/tide-ui@0.1.0-beta.5
  - @envoyos/tide-x@0.1.0-beta.5

## 0.1.0-beta.4

### Minor Changes

- 357e01b: Connect the extension with one press. Settings, Extension finds it in your browser, and the extension asks once before it connects. A code still works for another browser. Connecting and revoking a browser no longer asks you to sign in again. Paused captures, a missing connection or an unreachable server now show in the popup instead of Chrome's error list. The extension asks for the `scripting` permission.

### Patch Changes

- 2ee7eed: The popup no longer stays blank after an update. With X open as the browser started, the last build's background could hold up the new one until the next restart. The new one now takes over at once.
- Updated dependencies [357e01b]
- Updated dependencies [357e01b]
- Updated dependencies [fc700f3]
- Updated dependencies [52e5657]
  - @envoyos/tide-domain@0.1.0-beta.4
  - @envoyos/tide-ui@0.1.0-beta.4
  - @envoyos/tide-x@0.1.0-beta.4

## 0.1.0-beta.3

### Minor Changes

- ce74450: Keep no local copy of uploaded captures unless **Keep captures here** is set, and cap that copy at 256 MB, dropping the oldest first. Captures made offline still stay until cleared. Browsers set up before this keep their current setting.
- 15ef365: The extension no longer loses captures without a word: when this computer has no room for one, the popup says so and each X tab sends its captures again until they are stored. Pairing, Upload now, Clear, Pause and Offline say why they failed. Scripts in X's tabs can no longer pair, clear or read the status. Pair the extension again after this upgrade; choose Upload now before it.

### Patch Changes

- 0b5ce17: Brand the remaining ids, days and handles in the contract. `CycleRunning.cycleId`, `NotEnoughSignals.id` and `Conflict.existingId` carry their ids; a model `Origin` names one of the server's jobs; health days, spend rows and the context's day are a `Day`; an account's handle is a `Handle`; Ask's angle ids are an `AngleId`; draft reviews have a `ReviewId` and send `expiresAt` as a date-time; the MCP config has its shape.
- a716f73: Stop logging keys typed into tide's Ask panel and other fields inside closed shadow roots on X.
- 7913de3: Stop recording the start of a draft when you click into X's composer.
- c7bb33d: Stop capturing clicks, keys, videos and seen posts inside X's messages drawer on public pages.
- 2c54663: Tide's API contract is now version 4: typed list filters, typed preferences and Ask tool parts, branded IDs, and the platform's rate-limit errors. Update the extension and reload open Tide pages after upgrading the server.
- 45b4734: Tide's API contract is now version 5: media uploads send a SHA-256 and get Core's signed part URLs, live events name what changed, and rebuilds and restores can be started from Settings. Update the extension and reload open Tide pages after upgrading the server.
- 5b2c1ea: Tide's API contract is now version 6: People's list counts and Home's suggestion summary come from their own endpoints, and a live `people.changed` event tells People to read again. Update the extension and reload open Tide pages after upgrading the server.
- 649b599: Tide's API contract is now version 7: preferences carry the clock, 24-hour or 12-hour, that every screen, Ask and Telegram write times on. Update the extension and reload open Tide pages after upgrading the server.
- 05658f6: The popup counts only the items the installed version couldn't read, so an update that reads them clears the message.
- 07edf7b: The extension's Ask button and its "Reload X to reconnect" button use deeper blues that stay readable on X's white theme.
- 824e6de: Make the overlay cheap while scrolling X. It waits for X's changes to settle, works out where Ask goes once per post, ignores count and time updates, and re-renders a piece only when what it shows changed.
- 2619680: The extension's settings hide the pairing form once the browser is paired. Pair again shows it.
- f29915e: Form each upload batch by reading only the records it takes. With 500 MB queued, forming a batch now holds about 16 MB in memory instead of the whole queue.
- 6bff7d8: Show "Too many uploads" and wait as long as tide asks when it rate-limits uploads, instead of "Can't reach tide".
- bdc5c89: After an upgrade the extension runs its new background script. Before, the browser could keep the old build's, and the popup said the extension isn't answering.
- daa2d29: Count each capture's size without serializing its response body again for the queue and the local archive.
- fe29f21: Keep the device token where only the extension can read it, out of the storage that its scripts in X's pages see. Forget an earlier pairing's token once its captures have uploaded. Existing pairings move over on update.
- d7a216a: Stop retrying one failing upload forever. A server error now shows "Upload failed" instead of "Can't reach tide", backs off, and after five failures in a row sets the batch aside so later ones go; **Upload now** sends it again. A receipt the extension can't read counts the batch as stored. Network failures and 502, 503 and 504 answers still wait with the batch queued.
- 84a8daa: Write dates, times, relative times, counts, percentages and sizes through the shared formatter, so every screen and the extension write them the same way and times follow your clock. A person's exchanges read as sentences, like "They engaged 4 times. You engaged twice."
- 5b1372c: Load Inter, Inter Tight and JetBrains Mono from the app instead of relying on fonts installed on the device. Only the Latin variable files load, about 130 kB in all, and Home preloads Inter. Pages import `@envoyos/tide-ui/fonts.css` beside `styles.css`.
- 919f49a: Write separators as words instead of middle dots: "Review next: …", "Trial 1a2b3c4d, read only", "Tide on Chrome", and Telegram titles like "Tide: Replies".
- c448ac2: After time offline, the extension uploads what waited in smaller batches, so Tide stays responsive while it takes them.
- 4844e5d: Send list filters as repeated query keys (`status=kept&status=posted`) instead of comma lists. An unknown or malformed value is now a 400 instead of an empty result. This covers the suggestion, memory, activity timeline and overlay filters.
- eb9f496: A rate limited or oversized request now gets the platform's typed `RateLimited` or `PayloadTooLarge` error, so the web app keeps showing the last data while throttled and the extension reports too many pairing tries reliably.
- 4be2d0b: Say how long someone has waited the same way in the app and the X overlay ("Waiting 5h", "Waiting 2d"), and keep the person chip's wait current by reading it against a clock the caller passes.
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
- Updated dependencies [7f5826a]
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
- Updated dependencies [074da0b]
  - @envoyos/tide-ui@0.1.0-beta.3
  - @envoyos/tide-domain@0.1.0-beta.3
  - @envoyos/tide-x@0.1.0-beta.3

## 0.1.0-beta.2

### Patch Changes

- @envoyos/tide-domain@0.1.0-beta.2
  - @envoyos/tide-ui@0.1.0-beta.2
  - @envoyos/tide-x@0.1.0-beta.2

## 0.1.0-beta.1

### Patch Changes

- @envoyos/tide-domain@0.1.0-beta.1
  - @envoyos/tide-ui@0.1.0-beta.1
  - @envoyos/tide-x@0.1.0-beta.1
