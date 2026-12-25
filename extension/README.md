# Tide browser extension

The extension captures activity while you browse X. It can display suggestions, check drafts, and help prepare a reply. You review and submit posts yourself.

## Load and pair

For a release build, follow the [installation and upgrade steps](../README.md#upgrade-the-extension). Start at step 2 below after loading the verified zip.

1. Run `pnpm --filter @envoyos/tide-extension build` at the repository root. In Chromium's extension settings, enable **Developer mode**, choose **Load unpacked**, and select `extension/dist`.
2. Check that Chromium shows `jcbcablfcefaegbmofdcnejcilajdpif`. Console sets the trusted origin from the signed release. Local development uses the extension key. For a manual install, set `TIDE_EXTENSION_ORIGIN=chrome-extension://jcbcablfcefaegbmofdcnejcilajdpif` on the Tide server and restart it. Without this setting, extension requests are denied.
3. In Tide, open **Settings**, then **Devices**. Choose **Pair the extension**. Name the browser. The code works once and expires in ten minutes.
4. Open the extension popup. Enter your Tide address, such as `https://tide.example.com`, and the code. Choose **Pair** and grant access to that host. The device receives `ingest`, `read`, and `ask` permissions. Read access covers the owner's other X accounts too.
5. Browse X and select **Upload now**. Check the last capture in Tide's extension settings. Reload the extension and refresh your X tabs after each rebuild.

After switching to the standalone server, pair again using a new code and the Tide address. Old tokens cannot be transferred.

Device tokens expire after 30 days. Revoke a lost browser under **Devices**. Pair each browser separately. Queued records stay with their original connection.

## Control capture

**Pause** stops new captures. **Offline** also disables uploads and the overlay. Offline captures remain on the computer until you clear them. Under **Keep captures here**, choose a retention period for a local copy. It is off by default and holds at most 256 MB; the oldest captures go first. Use **Download** in the options page to save a compressed file with one JSON record per line. Treat exports as private.

[The hook](src/content/page/Hook.ts) checks [operation rules](../x/src/Operations.ts) before reading a response. Direct messages, credentials, and payments are excluded. Nothing is recorded on [private pages](../x/src/Pages.ts) such as messages, Grok, settings, sign-in, or payments: no responses, page visits, seen posts, clicks, or copied links. The background drops any record that names a private page, and the queue and the export skip such records kept by older builds. The [relay](src/content/relay.ts) records visible posts and interface activity. The background reads the signed-in account ID from X's `twid` cookie. It keeps the handle the page shows only when the page was opened as that same account, so a tab left open after switching accounts in another tab can't name the wrong account.

[The queue](src/background/Queue.ts) stores batches in IndexedDB and preserves their IDs across retries. If the queue exceeds 512 MB, the oldest records expire. A batch Tide fails on five times in a row is set aside, so later batches can go. **Upload now** sends it again. A receipt this build can't read counts as stored, since Tide stores each batch ID once. For an upload failure, check the API address, device status, and pending count before clearing local records.

## Keep or export captures

Open extension options and choose **Offline** to keep captures on this computer without pairing or uploading. Offline mode keeps records until you clear them. When uploads are enabled, **Keep captures here** controls how long the local archive retains a copy, up to 256 MB.

Choose **Download** to export one account or all accounts for a time range. The [export](src/archive/Export.ts) writes compressed newline-delimited JSON. Each line holds one capture. Treat the archive as private and check the download before clearing local records.

## Use the overlay

- **Dots** identify posts with suggestions or matches. **Badges** show relationship details on profiles.
- **Ask** sends your question, account, and post ID to Tide. **Keep** saves a suggestion. **Use** attempts to insert it into the composer. Check the account before posting.
- **Check** sends draft text when you request a review. Review the [composer integration](src/content/overlay/Composer.ts) and [selectors](src/content/overlay/Selectors.ts) when X changes its interface.

Run `pnpm --filter @envoyos/tide-extension test --project unit` for capture and queue rules. Run `pnpm --filter @envoyos/tide-extension test --project browser` for extension checks in Chromium.

Run `pnpm --filter @envoyos/tide-extension bench` to measure the overlay's main-thread time on a scrolling timeline and the memory one upload batch takes with 500 MB queued. It takes under a minute and is not part of `pnpm check`.
