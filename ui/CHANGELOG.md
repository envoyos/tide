# @envoyos/tide-ui

## 0.1.0-beta.5

### Patch Changes

- @envoyos/tide-domain@0.1.0-beta.5

## 0.1.0-beta.4

### Minor Changes

- 357e01b: A cleaner Tide. Every select, date field and disclosure comes from the UI kit, icons are one set in three sizes, and Settings has one short row per setting. Settings, Agent starts with how to run a cycle, and an empty Suggestions list leads there.

### Patch Changes

- fc700f3: Type preferences, facts, examples and ideas into memory yourself, on an account's page or in Settings, Memory. Agents now read an account's facts and the examples you type, and memory holds about ten times more. Ask tide carries as much of it as its model has room for.
- 52e5657: Home shows only what needs you: suggestions to review, people waiting for a reply, what goes out next and your followers. Growth, People, Ask tide and Activity use the full width, without side borders.
- Updated dependencies [357e01b]
- Updated dependencies [fc700f3]
  - @envoyos/tide-domain@0.1.0-beta.4

## 0.1.0-beta.3

### Minor Changes

- 66d8c4d: Fix broken sentences and labels. The goal card says "Gain 1 follower a day to reach it". The audience heatmap reads "Best: Monday 21:00" on your clock. A post's pace reads "over 3 hours". Settings, Profile names the EnvoyOS account row, and Manage account no longer shows a sign-out icon. Table headers are sentence case, "Eng. rate" is "Engagement rate", and storage sizes share one style. `formatBytes` is gone from `tide/settings/usage-bar`: use `numbers.bytes` from `@envoyos/tide-ui/format`.
- 6caba8d: `CycleRow`, `LinkGroup`, `AccountRelation`, `ProfileHeader`, `PostSightings` and the memory entry parts write their dates and times through `useFormat`. `CycleRow` no longer takes `timeZone`: wrap it in `FormatProvider`.
- 7968b5d: Add `@envoyos/tide-ui/format` and `FormatProvider`/`useFormat`: one formatter for displayed times, dates and numbers, in the owner's zone and on their clock. It replaces `tide/time-words`, the time picker's `twelveHour` and `twentyFourHour`, and each row's `timeZone` prop. `hourCycle` is now `"h23" | "h12"` and defaults to the provider's clock.
- 93acb7c: A selectable `DataTable` needs a `rowLabel`, so a screen reader hears which row each checkbox selects. Skeleton rows are hidden from screen readers, and the table says it is busy while loading.
- fce2958: TimePicker names times on a 24-hour clock by default; pass `hourCycle={12}` for "9:30 PM". A value between steps gets its own option, so it shows as chosen, and a value of 1440 or more wraps to the next day instead of reading "24:00". A step that isn't a positive whole number falls back to 15, and a step that doesn't divide the day still offers its last slot. `twentyFourHour` formats minutes as "21:30", beside `twelveHour`.

### Patch Changes

- 9534e12: Tide opens in the accent colour you picked, instead of showing blue until your settings load.
- 9388b9a: Screen readers and voice control hear what the screen shows: the accounts switcher, the user menu, the calendar's "To schedule" button and calendar posts now carry their visible words in their names. Shares printed inside Growth's niche bar are dark text, readable in light mode.
- caa7dbf: Show activity, search, video, interaction and memory history times on the owner's clock, not the browser's, so they agree with the day headings above them.
- b329e54: Lay posts close in time side by side on the calendar instead of stacking them over each other. A block's text breaks between words and ends in an ellipsis; hovering or focusing it shows the whole post.
- e62e7e1: The calendar shows and saves the right time around clock changes: a post at a time your browser's own zone skips no longer shows an hour late, a post moved within a repeated hour stays on its side of the change, and Alt with an arrow steps through a skipped hour.
- 18ffa17: Offer the List view on the desktop calendar too, so a link to `/calendar?view=agenda` opens with List selected.
- 6610f26: Dragging a post on the calendar no longer leaves listeners behind, so the calendar stays fast after many drags.
- c476df9: A `PostCalendar` with `shortcuts={false}` registers no keys, so pages with several calendars claim each shortcut once.
- 06cfaf8: Moving a post on the calendar while its schedule is still saving keeps it on the grid, and the move saves after the schedule, so the post ends up where it was dropped last.
- 0d812cd: Space calendar posts by their real time in the hour a clock change repeats, so the "Too close" warning matches the server.
- 5d768da: Write each label on a time chart's value axis once. A narrow range of large counts showed "4.8K" twice; it now shows "4,750" and "4,800".
- 417f64a: Smoothed chart lines and areas no longer swing past their data points, so a gentle rise before a jump stays above zero.
- 1d88652: The command palette footer draws its key hints with `Kbd`, so they match the key caps everywhere else.
- 6d16371: `DataTable` keys (/, J, K, X, Escape) now work only while focus is in the table. With two tables on a screen, hovering one no longer moves or selects rows in both.
- f158095: `DataTable` keeps its table semantics in the phone card layout: every part names its role, and a column with no sort control keeps its header for screen readers instead of hiding it.
- bb2c054: "Select all" in a table now selects the rows on the current page only, and bulk actions skip rows the search hides.
- b612645: Keep every character typed or pasted into a reply idea, a video hook or an article title. The count turns red and says how far over the limit it is, and Save waits until it fits.
- 0a0586e: Removing a draft image while it uploads stops the transfer. An image over X's size limit (5 MB, or 15 MB for a GIF) is refused before it is sent, and the editor says why. An upload whose confirmation fails takes the image back out, so trying again can't attach it twice.
- c57fbbc: The note, skip, schedule and edit dialogs handle a failed submit the same way: they stay open with what you entered, say it didn't go through, and let you try again.
- f557c66: `Field` hands its element to a caller's `ref` instead of dropping it.
- 7cac73d: Keep the focus ring at 3:1 or better with every accent. With the yellow accent it was 2.5:1 on white. The ring now reads `--color-focus`.
- 279b805: Keep the keyboard focus ring on a checked `RadioCard` and on pressed outline toggles, alone or joined in a `ToggleGroup`. The checked or pressed border used to replace it.
- a4fb411: Inset focus rings in tabs, accordions, items, tables, menus, the new-items pill, videos and search fields use the focus color, so they keep 3:1 contrast in every accent.
- 96ca54b: Show a follow tie in the same words and colour on a person's account panel and in their relationship badges: "Follows you" no longer turns grey in one and blue in the other.
- bb5cc1e: FormSummary announces through its `alert` role alone, so screen readers no longer read a form's errors twice.
- 84a8daa: Write dates, times, relative times, counts, percentages and sizes through the shared formatter, so every screen and the extension write them the same way and times follow your clock. A person's exchanges read as sentences, like "They engaged 4 times. You engaged twice."
- e149a53: Open Home with 337 kB of JavaScript instead of 474 kB gzip. Toasts, the Ask sheet, the phone menu, the sidebar menus, the connection note, keyboard shortcuts and their motion load once the browser is idle, or at once when used first. Import `Toaster` from `@envoyos/tide-ui/toaster` and `AccountStack` from `@envoyos/tide-ui/tide/account-stack`.
- 500e63e: Word every action an account takes in a person's history, including a deleted post, and read a kind tide has no words for yet as "interacted with them" instead of its raw name.
- 5b1372c: Load Inter, Inter Tight and JetBrains Mono from the app instead of relying on fonts installed on the device. Only the Latin variable files load, about 130 kB in all, and Home preloads Inter. Pages import `@envoyos/tide-ui/fonts.css` beside `styles.css`.
- 94921c8: A loading submit button no longer submits its form again, so a double click on a slow request makes one token, pairing code or tag save. Assistive technology now reads the button as unavailable while it loads.
- cfed67b: Hide keyboard shortcut hints in menus that open as a phone's bottom sheet.
- e912ab3: `Meter` and `Progress` bars fill from the start edge, so they grow from the right in right-to-left pages.
- 1c58814: NumberInput puts `aria-describedby`, `aria-invalid`, `autoComplete` and `inputMode` on its input instead of the wrapper, and its unit now describes the input, so a screen reader reads "4, seats".
- 5a3a703: Give each option one name everywhere: "Match system" for the theme, "Pair the extension" for pairing, "Draft a reply" for replies, and "Last 7 days" style names for every range, in Library, Growth, What works and the charts.
- dfa0933: PasswordInput puts `aria-describedby`, `aria-invalid` and `inputMode` on its input instead of the wrapper. While Caps Lock is on, the badge describes the input, so screen readers hear it too.
- 3dce388: Count a bare domain such as `tide.dev` as a 23-character link, as X does, and colour the draft preview by the same rules: an email address is no link, a hashtag takes accented letters, and a link keeps a closing bracket it opened.
- 7fafd14: Links in a post's text and its "Replying to" line are faintly underlined, so colour alone no longer sets them apart. A post's name and time links are at least 24px tall, a quoted post's small avatar no longer links beside its author's name, and a copy field that scrolls can be reached with the keyboard.
- 7e08ff4: A post's metric row no longer draws counts over each other at narrow widths. In rows narrower than about 23rem the views count, then the bookmarks count, leave the row and stay announced to screen readers.
- 25fdb2c: `ItemLink` takes a `render` prop for a router's `<Link>`, and activity, video, interaction and person rows that open as a whole use it with one shared hover and focus ring.
- 524065a: Add `scroll-fade-x`, which fades the edge a sideways row hides content past. Ask's follow-up chips use it.
- b668ea2: Show scrollbars faintly, at 40%, on touch screens and while the keyboard focuses inside a `ScrollArea`, so a scrollable region is visible without a hover.
- c16c448: Loading skeletons fit the screen: People, Home, Activity and Growth no longer scroll sideways while they load, at phone or desktop width.
- 054e624: When a skip fails, the reasons you picked and your note are there again the next time you open it.
- 330b353: Tables hide the "/" search hint on touch screens, which have no key to press.
- 8fb9170: Slider announces the value as its bubble shows it, so a percent slider reads "42%", not "0.42". A range's thumbs are named "Minimum" and "Maximum" unless `thumbLabels` names them.
- 38775d4: `Sparkline` with fewer than two values draws an empty surface of its height instead of a broken chart, so callers need no guard.
- 7dafb5f: Show Edit, Keep, Schedule and Skip on each suggestion row, as far as its status allows. The row the J and K keys select is tinted with an accent bar. Keep uses a bookmark icon.
- d0a91bc: Move a checked `Switch` thumb left in right-to-left text instead of past the track's edge, and give the small and medium switches a 24 px tall tap target.
- 68c9662: `Table` parts name their table roles, so a stacked table on a narrow screen still reads as a table with rows and column headers in Safari.
- a7d1c90: Open in the stored dark theme without a light frame first, including the launch screen. The account's theme is cached on the device for the next load, a theme choice shows at once instead of after the save returns, and it reverts if the save throws. Pages add `themeBoot()` from `@envoyos/tide-ui/lib/theme-boot` to their Vite plugins.
- 44c15c7: An image added to a thread post after the posts were reordered now attaches to that post, not to whichever post first held its place.
- 5c0e7f6: Open Tide with a single verified workspace request. Restore account selections, show account controls while analytics load and download Ask and command search on demand.
- d190aa9: Invite testers to fictional Tide accounts and share a fixed draft excerpt with optional image previews and comments. Both features default off. This beta requires a fresh Tide database and matching EnvoyOS workspace and document support. Transfer tickets also require an owner browser session.
- 401a2c5: Toasts created as a success or an error now buzz once when they appear, and every toast has a close button. Under reduced motion the toast icon fades instead of springing, and the icon swap no longer animates a blur.
- 8c8d8a6: Turn storage and budget bars amber from 80% and red when full, and say "near the limit", "limit reached" or "over the limit" beside the share. Below the limit the share no longer rounds up to 100%. Storage shows "Other and reserved" in grey.
- 74456d5: Fade the video player's play and sound icons under reduced motion, instead of scaling and blurring them.
- 4be2d0b: Say how long someone has waited the same way in the app and the X overlay ("Waiting 5h", "Waiting 2d"), and keep the person chip's wait current by reading it against a clock the caller passes.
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
  - @envoyos/tide-domain@0.1.0-beta.3

## 0.1.0-beta.2

### Patch Changes

- @envoyos/tide-domain@0.1.0-beta.2

## 0.1.0-beta.1

### Patch Changes

- @envoyos/tide-domain@0.1.0-beta.1
